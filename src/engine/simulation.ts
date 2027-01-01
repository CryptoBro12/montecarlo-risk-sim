import { MAX_DERISK_TIERS, SAMPLE_PATH_COUNT, SENSITIVITY_RISK_LEVELS, cloneDeriskTiers } from '../lib/presets'
import type {
  ComparisonSnapshot,
  DeriskComparison,
  DeriskTier,
  HistogramBin,
  RiskZone,
  SensitivityRow,
  SimulationParams,
  SimulationResult,
} from '../types'
import { mixSeed, mulberry32 } from './rng'
import { clamp, percentileSorted, sortNumeric } from './stats'

const EQUITY_FLOOR = 0
const MIN_RISK_USD = 1e-9

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

/**
 * Clamp, sort, and reconcile up to three de-risking tiers.
 * Enabled tiers are ordered by rising drawdown. A deeper tier never
 * uses a larger multiplier than a shallower enabled tier.
 */
export function sanitizeDeriskTiers(input: DeriskTier[] | undefined): DeriskTier[] {
  const source = Array.isArray(input) ? input.slice(0, MAX_DERISK_TIERS) : cloneDeriskTiers()
  const cleaned = source.map((tier) => ({
    enabled: Boolean(tier?.enabled),
    drawdownPct: clamp(finiteOr(Number(tier?.drawdownPct), 0.1), 0.1, 100),
    riskMultiplier: clamp(finiteOr(Number(tier?.riskMultiplier), 1), 0.01, 1),
  }))

  cleaned.sort((a, b) => a.drawdownPct - b.drawdownPct || a.riskMultiplier - b.riskMultiplier)

  let previousMultiplier = 1
  for (const tier of cleaned) {
    if (!tier.enabled) continue
    if (tier.riskMultiplier > previousMultiplier) {
      tier.riskMultiplier = previousMultiplier
    }
    previousMultiplier = tier.riskMultiplier
  }

  return cleaned
}

export function sanitizeParams(input: SimulationParams): SimulationParams {
  const startingBalance = Math.max(1, input.startingBalance)
  const riskPercent = clamp(input.riskPercent, 0.01, 100)
  const riskFixedUsd = Math.max(0.01, input.riskFixedUsd)
  return {
    ...input,
    startingBalance,
    riskPercent,
    riskFixedUsd,
    winRate: clamp(input.winRate, 0, 100),
    rewardRisk: Math.max(0, input.rewardRisk),
    tradeCount: Math.round(clamp(input.tradeCount, 1, 5_000)),
    runCount: Math.round(clamp(input.runCount, 1, 20_000)),
    feeValue: Math.max(0, input.feeValue),
    profitTargetPct: Math.max(0.01, input.profitTargetPct),
    maxTotalDrawdownPct: clamp(input.maxTotalDrawdownPct, 0.01, 100),
    maxDailyDrawdownPct: clamp(input.maxDailyDrawdownPct, 0.01, 100),
    tradesPerDay: Math.max(1, Math.round(input.tradesPerDay)),
    seed: input.seed >>> 0,
    ruinDrawdownPct: clamp(input.ruinDrawdownPct, 0.01, 100),
    deriskEnabled: Boolean(input.deriskEnabled),
    deriskTiers: sanitizeDeriskTiers(input.deriskTiers),
  }
}

/**
 * Theoretical expectancy in R, independent of path compounding.
 * Fees quoted in percent of equity are converted to R using the
 * initial risk size so the figure stays comparable across modes.
 * Drawdown de-risking does not change this closed-form figure: it
 * scales later position size, not the underlying R distribution.
 */
export function theoreticalExpectancyR(params: SimulationParams): number {
  const p = sanitizeParams(params)
  const win = p.winRate / 100
  const feeR = feeInR(p, p.startingBalance, initialRiskUsd(p))
  return win * p.rewardRisk - (1 - win) - feeR
}

export function theoreticalExpectancyUsd(params: SimulationParams): number {
  const p = sanitizeParams(params)
  return theoreticalExpectancyR(p) * initialRiskUsd(p)
}

export function initialRiskUsd(params: SimulationParams): number {
  if (params.riskMode === 'fixed') return params.riskFixedUsd
  return params.startingBalance * (params.riskPercent / 100)
}

export function breachThresholdPct(params: SimulationParams): number {
  return params.propFirmEnabled ? params.maxTotalDrawdownPct : params.ruinDrawdownPct
}

/**
 * Risk multiplier from the current peak-to-trough drawdown.
 * Full size (1) returns as soon as drawdown recovers below the first
 * enabled tier, including when equity prints a new high.
 */
export function deriskRiskMultiplier(params: SimulationParams, equity: number, peak: number): number {
  if (!params.deriskEnabled || peak <= 0) return 1
  const drawdownPct = ((peak - equity) / peak) * 100
  let multiplier = 1
  for (const tier of params.deriskTiers) {
    if (!tier.enabled) continue
    if (drawdownPct + 1e-12 >= tier.drawdownPct) {
      multiplier = Math.min(multiplier, tier.riskMultiplier)
    }
  }
  return multiplier
}

function feeInR(params: SimulationParams, equity: number, riskUsd: number): number {
  if (!params.feesEnabled || params.feeValue <= 0 || riskUsd <= MIN_RISK_USD) return 0
  if (params.feeUnit === 'r') return params.feeValue
  return (equity * (params.feeValue / 100)) / riskUsd
}

function riskAmountUsd(params: SimulationParams, equity: number, peak: number): number {
  if (equity <= EQUITY_FLOOR) return 0
  const base = params.riskMode === 'fixed' ? Math.min(params.riskFixedUsd, equity) : equity * (params.riskPercent / 100)
  return base * deriskRiskMultiplier(params, equity, peak)
}

interface PathOutcome {
  equityPath: Float64Array
  finalEquity: number
  maxDrawdown: number
  maxLosingStreak: number
  ruined: boolean
  breached: boolean
  profitable: boolean
  propPassed: boolean
  propFailed: boolean
}

function simulatePath(params: SimulationParams, rng: () => number): PathOutcome {
  const steps = params.tradeCount
  const equityPath = new Float64Array(steps + 1)
  const start = params.startingBalance
  const winProb = params.winRate / 100
  const threshold = breachThresholdPct(params) / 100
  const dailyLimit = params.maxDailyDrawdownPct / 100
  const profitTarget = start * (1 + params.profitTargetPct / 100)
  const staticFloor = start * (1 - params.maxTotalDrawdownPct / 100)

  let equity = start
  let peak = start
  let maxDrawdown = 0
  let losingStreak = 0
  let maxLosingStreak = 0
  let dayStartEquity = start
  let tradesToday = 0
  let ruined = false
  let breached = false
  let propPassed = false
  let propFailed = false

  equityPath[0] = equity

  for (let trade = 1; trade <= steps; trade += 1) {
    if (equity <= EQUITY_FLOOR) {
      ruined = true
      equity = EQUITY_FLOOR
      equityPath[trade] = equity
      continue
    }

    const riskUsd = riskAmountUsd(params, equity, peak)
    if (riskUsd <= MIN_RISK_USD) {
      ruined = true
      equity = EQUITY_FLOOR
      equityPath[trade] = equity
      continue
    }

    const won = rng() < winProb
    let rMultiple = won ? params.rewardRisk : -1
    rMultiple -= feeInR(params, equity, riskUsd)

    equity = Math.max(EQUITY_FLOOR, equity + riskUsd * rMultiple)

    if (won) {
      losingStreak = 0
    } else {
      losingStreak += 1
      if (losingStreak > maxLosingStreak) maxLosingStreak = losingStreak
    }

    if (equity > peak) peak = equity
    const drawdown = peak > 0 ? (peak - equity) / peak : 1
    if (drawdown > maxDrawdown) maxDrawdown = drawdown

    if (equity <= EQUITY_FLOOR) ruined = true
    if (maxDrawdown + 1e-12 >= threshold) breached = true
    if ((start - equity) / start + 1e-12 >= threshold) breached = true

    if (params.propFirmEnabled && !propPassed && !propFailed) {
      const dailyDrawdown = dayStartEquity > 0 ? (dayStartEquity - equity) / dayStartEquity : 1
      const hitTotal = equity <= staticFloor + 1e-9
      const hitDaily = dailyDrawdown + 1e-12 >= dailyLimit
      if (hitTotal || hitDaily || ruined) {
        propFailed = true
      } else if (equity + 1e-9 >= profitTarget) {
        propPassed = true
      }
    }

    tradesToday += 1
    if (tradesToday >= params.tradesPerDay) {
      tradesToday = 0
      dayStartEquity = equity
    }

    equityPath[trade] = equity
  }

  if (maxDrawdown + 1e-12 >= threshold) breached = true

  return {
    equityPath,
    finalEquity: equity,
    maxDrawdown,
    maxLosingStreak,
    ruined,
    breached,
    profitable: equity > start,
    propPassed,
    propFailed,
  }
}

function histogram(values: ArrayLike<number>, binCount: number, asPercent: boolean): HistogramBin[] {
  if (values.length === 0) return []
  let min = values[0]
  let max = values[0]
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] < min) min = values[i]
    if (values[i] > max) max = values[i]
  }
  if (min === max) {
    const label = asPercent ? `${(min * 100).toFixed(1)}%` : `${min}`
    return [{ start: min, end: max, count: values.length, label }]
  }

  const width = (max - min) / binCount
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const start = min + i * width
    const end = i === binCount - 1 ? max : start + width
    const label = asPercent
      ? `${(start * 100).toFixed(0)}–${(end * 100).toFixed(0)}%`
      : `${Math.round(start)}–${Math.round(end)}`
    return { start, end, count: 0, label }
  })

  for (let i = 0; i < values.length; i += 1) {
    const value = values[i]
    let index = Math.floor((value - min) / width)
    if (index >= binCount) index = binCount - 1
    if (index < 0) index = 0
    bins[index].count += 1
  }
  return bins
}

function zoneFor(ruinProbability: number, breachProbability: number, riskPercent: number): RiskZone {
  if (ruinProbability >= 0.1 || breachProbability >= 0.35 || riskPercent >= 3) return 'danger'
  if (ruinProbability >= 0.02 || breachProbability >= 0.15 || riskPercent >= 2) return 'caution'
  return 'safe'
}

function runCore(
  params: SimulationParams,
  collectCurves: boolean,
): {
  finals: Float64Array
  maxDrawdowns: Float64Array
  losingStreaks: Float64Array
  profitCount: number
  ruinCount: number
  breachCount: number
  passCount: number
  failCount: number
  incompleteCount: number
  bands: SimulationResult['equityBands'] | null
  samplePaths: number[][]
} {
  const runs = params.runCount
  const steps = params.tradeCount
  const finals = new Float64Array(runs)
  const maxDrawdowns = new Float64Array(runs)
  const losingStreaks = new Float64Array(runs)
  const curves = collectCurves ? new Float64Array(runs * (steps + 1)) : null

  let profitCount = 0
  let ruinCount = 0
  let breachCount = 0
  let passCount = 0
  let failCount = 0
  let incompleteCount = 0

  const master = mulberry32(params.seed)

  for (let run = 0; run < runs; run += 1) {
    const pathSeed = mixSeed(params.seed, run + 1) ^ Math.floor(master() * 0xffffffff)
    const outcome = simulatePath(params, mulberry32(pathSeed >>> 0))
    finals[run] = outcome.finalEquity
    maxDrawdowns[run] = outcome.maxDrawdown
    losingStreaks[run] = outcome.maxLosingStreak
    if (outcome.profitable) profitCount += 1
    if (outcome.ruined) ruinCount += 1
    if (outcome.breached) breachCount += 1
    if (params.propFirmEnabled) {
      if (outcome.propPassed) passCount += 1
      else if (outcome.propFailed) failCount += 1
      else incompleteCount += 1
    }
    if (curves) {
      curves.set(outcome.equityPath, run * (steps + 1))
    }
  }

  let bands: SimulationResult['equityBands'] | null = null
  const samplePaths: number[][] = []

  if (curves) {
    const p10: number[] = []
    const p25: number[] = []
    const p50: number[] = []
    const p75: number[] = []
    const p90: number[] = []
    const column = new Float64Array(runs)

    for (let t = 0; t <= steps; t += 1) {
      for (let run = 0; run < runs; run += 1) {
        column[run] = curves[run * (steps + 1) + t]
      }
      const sorted = sortNumeric(column)
      p10.push(percentileSorted(sorted, 0.1))
      p25.push(percentileSorted(sorted, 0.25))
      p50.push(percentileSorted(sorted, 0.5))
      p75.push(percentileSorted(sorted, 0.75))
      p90.push(percentileSorted(sorted, 0.9))
    }

    bands = { p10, p25, p50, p75, p90 }

    const sampleCount = Math.min(SAMPLE_PATH_COUNT, runs)
    for (let i = 0; i < sampleCount; i += 1) {
      const runIndex = Math.floor((i * (runs - 1)) / Math.max(1, sampleCount - 1))
      const path: number[] = []
      const offset = runIndex * (steps + 1)
      for (let t = 0; t <= steps; t += 1) path.push(curves[offset + t])
      samplePaths.push(path)
    }
  }

  return {
    finals,
    maxDrawdowns,
    losingStreaks,
    profitCount,
    ruinCount,
    breachCount,
    passCount,
    failCount,
    incompleteCount,
    bands,
    samplePaths,
  }
}

function snapshotFromCore(
  params: SimulationParams,
  core: ReturnType<typeof runCore>,
): ComparisonSnapshot {
  const sortedFinals = sortNumeric(core.finals)
  const sortedDd = sortNumeric(core.maxDrawdowns)
  const runs = params.runCount
  return {
    medianMaxDrawdown: percentileSorted(sortedDd, 0.5),
    p95MaxDrawdown: percentileSorted(sortedDd, 0.95),
    ruinProbability: core.ruinCount / runs,
    medianFinalEquity: percentileSorted(sortedFinals, 0.5),
    passProbability: params.propFirmEnabled ? core.passCount / runs : null,
  }
}

function comparisonFor(params: SimulationParams, withCore: ReturnType<typeof runCore>): DeriskComparison | null {
  if (!params.deriskEnabled) return null
  const baselineParams: SimulationParams = { ...params, deriskEnabled: false }
  const withoutCore = runCore(baselineParams, false)
  return {
    withDerisk: snapshotFromCore(params, withCore),
    withoutDerisk: snapshotFromCore(baselineParams, withoutCore),
  }
}

function sensitivityFor(params: SimulationParams): SensitivityRow[] {
  const sensitivityRuns = Math.min(params.runCount, 1_000)
  return SENSITIVITY_RISK_LEVELS.map((riskPercent, index) => {
    const variant: SimulationParams = {
      ...params,
      riskMode: 'percent',
      riskPercent,
      runCount: sensitivityRuns,
      seed: mixSeed(params.seed, 10_000 + index),
    }
    const core = runCore(variant, false)
    const sortedFinals = sortNumeric(core.finals)
    const sortedDd = sortNumeric(core.maxDrawdowns)
    const ruinProbability = core.ruinCount / sensitivityRuns
    const breachProbability = core.breachCount / sensitivityRuns
    return {
      riskPercent,
      ruinProbability,
      breachProbability,
      profitProbability: core.profitCount / sensitivityRuns,
      medianMaxDrawdown: percentileSorted(sortedDd, 0.5),
      p95MaxDrawdown: percentileSorted(sortedDd, 0.95),
      medianFinalEquity: percentileSorted(sortedFinals, 0.5),
      zone: zoneFor(ruinProbability, breachProbability, riskPercent),
    }
  })
}

export function runSimulation(rawParams: SimulationParams): SimulationResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const params = sanitizeParams(rawParams)
  const core = runCore(params, true)
  const sortedFinals = sortNumeric(core.finals)
  const sortedDd = sortNumeric(core.maxDrawdowns)
  const sortedStreaks = sortNumeric(core.losingStreaks)
  const runs = params.runCount
  const medianFinalEquity = percentileSorted(sortedFinals, 0.5)

  const result: SimulationResult = {
    params,
    expectancyR: theoreticalExpectancyR(params),
    expectancyUsd: theoreticalExpectancyUsd(params),
    medianFinalEquity,
    medianReturnPct: ((medianFinalEquity - params.startingBalance) / params.startingBalance) * 100,
    p10FinalEquity: percentileSorted(sortedFinals, 0.1),
    p90FinalEquity: percentileSorted(sortedFinals, 0.9),
    profitProbability: core.profitCount / runs,
    ruinProbability: core.ruinCount / runs,
    breachProbability: core.breachCount / runs,
    passProbability: params.propFirmEnabled ? core.passCount / runs : null,
    failProbability: params.propFirmEnabled ? core.failCount / runs : null,
    incompleteProbability: params.propFirmEnabled ? core.incompleteCount / runs : null,
    medianMaxDrawdown: percentileSorted(sortedDd, 0.5),
    p95MaxDrawdown: percentileSorted(sortedDd, 0.95),
    medianLosingStreak: percentileSorted(sortedStreaks, 0.5),
    p95LosingStreak: percentileSorted(sortedStreaks, 0.95),
    equityBands: core.bands ?? { p10: [], p25: [], p50: [], p75: [], p90: [] },
    samplePaths: core.samplePaths,
    maxDrawdownHistogram: histogram(core.maxDrawdowns, 12, true),
    losingStreakHistogram: histogram(core.losingStreaks, 10, false),
    sensitivity: sensitivityFor(params),
    breachThresholdPct: breachThresholdPct(params),
    elapsedMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) - started,
    comparison: comparisonFor(params, core),
  }

  return result
}

/** Exposed for unit tests that need a single deterministic path. */
export function simulateSinglePath(params: SimulationParams, seed = params.seed): PathOutcome {
  return simulatePath(sanitizeParams(params), mulberry32(seed >>> 0))
}
