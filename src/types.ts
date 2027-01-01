/** Risk sizing: percent of current equity, or a fixed USD amount per trade. */
export type RiskMode = 'percent' | 'fixed'

/** Optional trading-cost unit applied on every simulated trade. */
export type FeeUnit = 'r' | 'percent'

export type PresetId = 'conservative-swing' | 'aggressive-scalper' | 'prop-firm-challenge'

/** One drawdown threshold that scales risk per trade while the rule is active. */
export interface DeriskTier {
  enabled: boolean
  /** Peak-to-trough drawdown, in percent, that activates this tier. */
  drawdownPct: number
  /** Multiplier applied to the usual risk per trade. 0.5 means half size. */
  riskMultiplier: number
}

export interface SimulationParams {
  startingBalance: number
  riskMode: RiskMode
  /** Percent of current equity risked per trade when riskMode is "percent". */
  riskPercent: number
  /** Fixed USD amount risked per trade when riskMode is "fixed". */
  riskFixedUsd: number
  /** Win rate in percent, 0–100. */
  winRate: number
  /** Reward-to-risk ratio. A value of 2 means winners pay +2R. */
  rewardRisk: number
  tradeCount: number
  runCount: number
  feesEnabled: boolean
  feeUnit: FeeUnit
  feeValue: number
  propFirmEnabled: boolean
  profitTargetPct: number
  maxTotalDrawdownPct: number
  maxDailyDrawdownPct: number
  tradesPerDay: number
  seed: number
  /**
   * Peak-to-trough drawdown used as the ruin / breach threshold when
   * Prop Firm Challenge Mode is off. Prop mode uses maxTotalDrawdownPct.
   */
  ruinDrawdownPct: number
  /** When false, every path uses the configured full risk size. */
  deriskEnabled: boolean
  /** Up to three drawdown tiers. Ignored while deriskEnabled is false. */
  deriskTiers: DeriskTier[]
}

export interface EquityBands {
  p10: number[]
  p25: number[]
  p50: number[]
  p75: number[]
  p90: number[]
}

export interface HistogramBin {
  start: number
  end: number
  count: number
  label: string
}

export type RiskZone = 'safe' | 'caution' | 'danger'

export interface SensitivityRow {
  riskPercent: number
  ruinProbability: number
  breachProbability: number
  profitProbability: number
  medianMaxDrawdown: number
  p95MaxDrawdown: number
  medianFinalEquity: number
  zone: RiskZone
}

/** Compact metrics used for the with-vs-without de-risking comparison. */
export interface ComparisonSnapshot {
  medianMaxDrawdown: number
  p95MaxDrawdown: number
  ruinProbability: number
  medianFinalEquity: number
  passProbability: number | null
}

export interface DeriskComparison {
  withDerisk: ComparisonSnapshot
  withoutDerisk: ComparisonSnapshot
}

export interface SimulationResult {
  params: SimulationParams
  expectancyR: number
  expectancyUsd: number
  medianFinalEquity: number
  medianReturnPct: number
  p10FinalEquity: number
  p90FinalEquity: number
  profitProbability: number
  ruinProbability: number
  breachProbability: number
  passProbability: number | null
  failProbability: number | null
  incompleteProbability: number | null
  medianMaxDrawdown: number
  p95MaxDrawdown: number
  medianLosingStreak: number
  p95LosingStreak: number
  equityBands: EquityBands
  samplePaths: number[][]
  maxDrawdownHistogram: HistogramBin[]
  losingStreakHistogram: HistogramBin[]
  sensitivity: SensitivityRow[]
  breachThresholdPct: number
  elapsedMs: number
  /** Present only when drawdown de-risking is enabled. */
  comparison: DeriskComparison | null
}

export interface WorkerRequest {
  type: 'run'
  requestId: number
  params: SimulationParams
}

export interface WorkerSuccess {
  type: 'result'
  requestId: number
  result: SimulationResult
}

export interface WorkerFailure {
  type: 'error'
  requestId: number
  message: string
}

export type WorkerResponse = WorkerSuccess | WorkerFailure
