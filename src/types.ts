/** Risk sizing: percent of current equity, or a fixed USD amount per trade. */
export type RiskMode = 'percent' | 'fixed'

/** Optional trading-cost unit applied on every simulated trade. */
export type FeeUnit = 'r' | 'percent'

export type PresetId = 'conservative-swing' | 'aggressive-scalper' | 'prop-firm-challenge'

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
