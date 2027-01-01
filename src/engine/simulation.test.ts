import { describe, expect, it } from 'vitest'
import { DEFAULT_DERISK_TIERS, DEFAULT_PARAMS, PRESETS, cloneDeriskTiers } from '../lib/presets'
import type { SimulationParams } from '../types'
import { mulberry32 } from './rng'
import {
  deriskRiskMultiplier,
  initialRiskUsd,
  runSimulation,
  sanitizeDeriskTiers,
  sanitizeParams,
  simulateSinglePath,
  theoreticalExpectancyR,
  theoreticalExpectancyUsd,
} from './simulation'
import { percentileSorted } from './stats'

function params(overrides: Partial<SimulationParams> = {}): SimulationParams {
  return {
    ...DEFAULT_PARAMS,
    runCount: 400,
    tradeCount: 80,
    seed: 7,
    ...overrides,
  }
}

describe('RNG', () => {
  it('is deterministic for a given seed', () => {
    const a = mulberry32(123)
    const b = mulberry32(123)
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
  })
})

describe('percentileSorted', () => {
  it('returns endpoints and the median', () => {
    const values = [1, 2, 3, 4, 5]
    expect(percentileSorted(values, 0)).toBe(1)
    expect(percentileSorted(values, 1)).toBe(5)
    expect(percentileSorted(values, 0.5)).toBe(3)
  })
})

describe('expectancy math', () => {
  it('matches the closed-form R expectancy', () => {
    const p = params({ winRate: 50, rewardRisk: 2, feesEnabled: false })
    expect(theoreticalExpectancyR(p)).toBeCloseTo(0.5, 10)
    expect(theoreticalExpectancyUsd(p)).toBeCloseTo(0.5 * initialRiskUsd(p), 10)
  })

  it('subtracts fees quoted in R from expectancy', () => {
    const p = params({ winRate: 50, rewardRisk: 2, feesEnabled: true, feeUnit: 'r', feeValue: 0.1 })
    expect(theoreticalExpectancyR(p)).toBeCloseTo(0.4, 10)
  })

  it('is negative at a 0% win rate and positive at 100%', () => {
    expect(theoreticalExpectancyR(params({ winRate: 0, feesEnabled: false }))).toBeCloseTo(-1, 10)
    expect(theoreticalExpectancyR(params({ winRate: 100, rewardRisk: 2, feesEnabled: false }))).toBeCloseTo(2, 10)
  })
})

describe('edge-case win rates', () => {
  it('never wins at a 0% win rate and finishes below the starting balance', () => {
    const result = runSimulation(params({ winRate: 0, feesEnabled: false, riskPercent: 1 }))
    expect(result.profitProbability).toBe(0)
    expect(result.medianFinalEquity).toBeLessThan(result.params.startingBalance)
    expect(result.medianLosingStreak).toBe(result.params.tradeCount)
    const path = simulateSinglePath(params({ winRate: 0, tradeCount: 20, feesEnabled: false }))
    expect(path.maxLosingStreak).toBe(20)
    expect(path.finalEquity).toBeLessThan(path.equityPath[0])
  })

  it('never loses at a 100% win rate and finishes above the starting balance', () => {
    const result = runSimulation(params({ winRate: 100, feesEnabled: false, rewardRisk: 2, riskPercent: 1 }))
    expect(result.profitProbability).toBe(1)
    expect(result.ruinProbability).toBe(0)
    expect(result.medianFinalEquity).toBeGreaterThan(result.params.startingBalance)
    expect(result.medianLosingStreak).toBe(0)
    const path = simulateSinglePath(params({ winRate: 100, tradeCount: 15, feesEnabled: false }))
    expect(path.maxLosingStreak).toBe(0)
    expect(path.finalEquity).toBeGreaterThan(path.equityPath[0])
  })
})

describe('fixed vs percent risk', () => {
  it('compounds percent risk and keeps fixed-dollar risk constant until ruin', () => {
    const percentPath = simulateSinglePath(
      params({
        winRate: 100,
        rewardRisk: 1,
        riskMode: 'percent',
        riskPercent: 10,
        tradeCount: 3,
        feesEnabled: false,
        startingBalance: 1_000,
      }),
    )
    // 1000 -> 1100 -> 1210 -> 1331
    expect(percentPath.equityPath[1]).toBeCloseTo(1_100, 8)
    expect(percentPath.equityPath[2]).toBeCloseTo(1_210, 8)
    expect(percentPath.equityPath[3]).toBeCloseTo(1_331, 8)

    const fixedPath = simulateSinglePath(
      params({
        winRate: 100,
        rewardRisk: 1,
        riskMode: 'fixed',
        riskFixedUsd: 100,
        tradeCount: 3,
        feesEnabled: false,
        startingBalance: 1_000,
      }),
    )
    expect(fixedPath.equityPath[1]).toBeCloseTo(1_100, 8)
    expect(fixedPath.equityPath[2]).toBeCloseTo(1_200, 8)
    expect(fixedPath.equityPath[3]).toBeCloseTo(1_300, 8)
  })

  it('treats a fixed risk larger than remaining equity as a full-equity bet', () => {
    const path = simulateSinglePath(
      params({
        winRate: 0,
        riskMode: 'fixed',
        riskFixedUsd: 5_000,
        startingBalance: 1_000,
        tradeCount: 3,
        feesEnabled: false,
      }),
    )
    expect(path.finalEquity).toBe(0)
    expect(path.ruined).toBe(true)
  })
})

describe('prop firm challenge', () => {
  it('records a pass when a 100% win-rate path reaches the profit target first', () => {
    const path = simulateSinglePath(
      params({
        winRate: 100,
        rewardRisk: 2,
        riskMode: 'percent',
        riskPercent: 1,
        startingBalance: 100_000,
        tradeCount: 40,
        feesEnabled: false,
        propFirmEnabled: true,
        profitTargetPct: 10,
        maxTotalDrawdownPct: 10,
        maxDailyDrawdownPct: 5,
        tradesPerDay: 5,
      }),
    )
    expect(path.propPassed).toBe(true)
    expect(path.propFailed).toBe(false)
  })

  it('records a fail when a 0% win-rate path breaches the total drawdown limit', () => {
    const path = simulateSinglePath(
      params({
        winRate: 0,
        riskMode: 'percent',
        riskPercent: 2,
        startingBalance: 100_000,
        tradeCount: 40,
        feesEnabled: false,
        propFirmEnabled: true,
        profitTargetPct: 10,
        maxTotalDrawdownPct: 10,
        maxDailyDrawdownPct: 50,
        tradesPerDay: 50,
      }),
    )
    expect(path.propFailed).toBe(true)
    expect(path.propPassed).toBe(false)
  })

  it('fails the challenge on a daily drawdown breach even if total DD is still inside the limit', () => {
    const path = simulateSinglePath(
      params({
        winRate: 0,
        riskMode: 'percent',
        riskPercent: 2,
        startingBalance: 100_000,
        tradeCount: 10,
        feesEnabled: false,
        propFirmEnabled: true,
        profitTargetPct: 10,
        maxTotalDrawdownPct: 20,
        maxDailyDrawdownPct: 5,
        tradesPerDay: 10,
      }),
    )
    expect(path.propFailed).toBe(true)
    expect(path.propPassed).toBe(false)
  })

  it('reports pass and fail probabilities that sum with incomplete runs to 1', () => {
    const result = runSimulation(
      params({
        propFirmEnabled: true,
        winRate: 50,
        rewardRisk: 2,
        riskPercent: 1,
        profitTargetPct: 8,
        maxTotalDrawdownPct: 10,
        maxDailyDrawdownPct: 5,
        tradesPerDay: 5,
        runCount: 300,
        tradeCount: 60,
      }),
    )
    expect(result.passProbability).not.toBeNull()
    expect(result.failProbability).not.toBeNull()
    expect(result.incompleteProbability).not.toBeNull()
    const total =
      (result.passProbability ?? 0) + (result.failProbability ?? 0) + (result.incompleteProbability ?? 0)
    expect(total).toBeCloseTo(1, 10)
  })
})

describe('aggregate simulation output', () => {
  it('is reproducible for the same seed and changes after a re-roll', () => {
    const a = runSimulation(params({ seed: 99, runCount: 200, tradeCount: 40 }))
    const b = runSimulation(params({ seed: 99, runCount: 200, tradeCount: 40 }))
    const c = runSimulation(params({ seed: 100, runCount: 200, tradeCount: 40 }))
    expect(a.medianFinalEquity).toBe(b.medianFinalEquity)
    expect(a.p95MaxDrawdown).toBe(b.p95MaxDrawdown)
    expect(a.medianFinalEquity).not.toBe(c.medianFinalEquity)
  })

  it('keeps equity-band percentiles ordered at every step', () => {
    const result = runSimulation(params({ runCount: 250, tradeCount: 30 }))
    const { p10, p25, p50, p75, p90 } = result.equityBands
    expect(p10).toHaveLength(31)
    for (let i = 0; i < p10.length; i += 1) {
      expect(p10[i]).toBeLessThanOrEqual(p25[i] + 1e-9)
      expect(p25[i]).toBeLessThanOrEqual(p50[i] + 1e-9)
      expect(p50[i]).toBeLessThanOrEqual(p75[i] + 1e-9)
      expect(p75[i]).toBeLessThanOrEqual(p90[i] + 1e-9)
    }
  })

  it('builds a six-row risk sensitivity table', () => {
    const result = runSimulation(params({ runCount: 200, tradeCount: 40 }))
    expect(result.sensitivity.map((row) => row.riskPercent)).toEqual([0.5, 1, 1.5, 2, 3, 5])
    for (const row of result.sensitivity) {
      expect(row.ruinProbability).toBeGreaterThanOrEqual(0)
      expect(row.ruinProbability).toBeLessThanOrEqual(1)
      expect(['safe', 'caution', 'danger']).toContain(row.zone)
    }
    expect(result.sensitivity[5].breachProbability).toBeGreaterThanOrEqual(
      result.sensitivity[0].breachProbability - 0.05,
    )
  })
})

describe('drawdown de-risking', () => {
  it('matches previous results for the same seed when de-risking is off', () => {
    const result = runSimulation(params({ deriskEnabled: false, seed: 7, runCount: 400, tradeCount: 80 }))
    expect(result.comparison).toBeNull()
    expect(result.medianMaxDrawdown).toBe(0.05851985059900015)
    expect(result.p95MaxDrawdown).toBe(0.10467508628127216)
    expect(result.ruinProbability).toBe(0)
    expect(result.medianFinalEquity).toBe(14771.161767600333)
    expect(result.breachProbability).toBe(0)
  })

  it('reduces P95 max drawdown for an aggressive config', () => {
    const aggressive = {
      ...PRESETS['aggressive-scalper'].params,
      seed: 42,
      deriskEnabled: false,
    }
    const baseline = runSimulation(aggressive)
    const derisked = runSimulation({
      ...aggressive,
      deriskEnabled: true,
      deriskTiers: cloneDeriskTiers(DEFAULT_DERISK_TIERS),
    })
    expect(derisked.comparison).not.toBeNull()
    expect(derisked.p95MaxDrawdown).toBeLessThan(baseline.p95MaxDrawdown)
    expect(derisked.comparison?.withoutDerisk.p95MaxDrawdown).toBe(baseline.p95MaxDrawdown)
    expect(derisked.comparison?.withDerisk.p95MaxDrawdown).toBe(derisked.p95MaxDrawdown)
  })

  it('orders tiers by drawdown and clamps invalid multipliers', () => {
    const sanitized = sanitizeDeriskTiers([
      { enabled: true, drawdownPct: 12, riskMultiplier: 0.8 },
      { enabled: true, drawdownPct: 4, riskMultiplier: 1.7 },
      { enabled: true, drawdownPct: 20, riskMultiplier: -2 },
    ])
    expect(sanitized.map((tier) => tier.drawdownPct)).toEqual([4, 12, 20])
    expect(sanitized[0].riskMultiplier).toBe(1)
    expect(sanitized[1].riskMultiplier).toBe(0.8)
    expect(sanitized[2].riskMultiplier).toBe(0.01)

    const deeperCannotIncrease = sanitizeDeriskTiers([
      { enabled: true, drawdownPct: 5, riskMultiplier: 0.25 },
      { enabled: true, drawdownPct: 10, riskMultiplier: 0.5 },
    ])
    expect(deeperCannotIncrease[1].riskMultiplier).toBe(0.25)
  })

  it('restores full size after recovery below the first tier or a new equity high', () => {
    const p = sanitizeParams(
      params({
        deriskEnabled: true,
        deriskTiers: cloneDeriskTiers(DEFAULT_DERISK_TIERS),
      }),
    )
    expect(deriskRiskMultiplier(p, 960, 1_000)).toBe(1)
    expect(deriskRiskMultiplier(p, 950, 1_000)).toBe(0.5)
    expect(deriskRiskMultiplier(p, 900, 1_000)).toBe(0.25)
    expect(deriskRiskMultiplier(p, 1_000, 1_000)).toBe(1)
    expect(deriskRiskMultiplier({ ...p, deriskEnabled: false }, 900, 1_000)).toBe(1)
  })

  it('scales fixed-USD risk after a drawdown and keeps percent fees consistent', () => {
    const path = simulateSinglePath(
      params({
        winRate: 0,
        riskMode: 'fixed',
        riskFixedUsd: 100,
        startingBalance: 1_000,
        tradeCount: 3,
        feesEnabled: false,
        deriskEnabled: true,
        deriskTiers: cloneDeriskTiers(DEFAULT_DERISK_TIERS),
      }),
    )
    // Trade 1 is full size. After a 10% drawdown, later trades use the 0.25× tier.
    expect(path.equityPath[1]).toBeCloseTo(900, 8)
    expect(path.equityPath[2]).toBeCloseTo(875, 8)
    expect(path.equityPath[3]).toBeCloseTo(850, 8)

    const withPercentFee = simulateSinglePath(
      params({
        winRate: 0,
        riskMode: 'fixed',
        riskFixedUsd: 100,
        startingBalance: 1_000,
        tradeCount: 2,
        feesEnabled: true,
        feeUnit: 'percent',
        feeValue: 1,
        deriskEnabled: true,
        deriskTiers: cloneDeriskTiers(DEFAULT_DERISK_TIERS),
      }),
    )
    // 1% of 1,000 = $10 fee on trade 1, then 1% of 890 on the reduced-size trade.
    expect(withPercentFee.equityPath[1]).toBeCloseTo(890, 8)
    expect(withPercentFee.equityPath[2]).toBeCloseTo(890 - 25 - 8.9, 8)
  })

  it('still reports challenge outcomes when prop mode and de-risking are both on', () => {
    const result = runSimulation(
      params({
        ...PRESETS['prop-firm-challenge'].params,
        deriskEnabled: true,
        deriskTiers: cloneDeriskTiers(DEFAULT_DERISK_TIERS),
        runCount: 300,
        tradeCount: 60,
        seed: 11,
      }),
    )
    expect(result.passProbability).not.toBeNull()
    expect(result.failProbability).not.toBeNull()
    expect(result.incompleteProbability).not.toBeNull()
    const total =
      (result.passProbability ?? 0) + (result.failProbability ?? 0) + (result.incompleteProbability ?? 0)
    expect(total).toBeCloseTo(1, 10)
    expect(result.comparison?.withDerisk.passProbability).toBe(result.passProbability)
    expect(result.comparison?.withoutDerisk.passProbability).not.toBeNull()
  })
})
