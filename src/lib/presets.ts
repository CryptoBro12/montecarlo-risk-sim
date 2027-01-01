import type { DeriskTier, PresetId, SimulationParams } from '../types'

export const DEFAULT_SEED = 42

export const MAX_DERISK_TIERS = 3

export const DEFAULT_DERISK_TIERS: DeriskTier[] = [
  { enabled: true, drawdownPct: 5, riskMultiplier: 0.5 },
  { enabled: true, drawdownPct: 10, riskMultiplier: 0.25 },
  { enabled: false, drawdownPct: 20, riskMultiplier: 0.1 },
]

export function cloneDeriskTiers(tiers: DeriskTier[] = DEFAULT_DERISK_TIERS): DeriskTier[] {
  return tiers.map((tier) => ({ ...tier }))
}

const DERISK_DEFAULTS = {
  deriskEnabled: false,
  deriskTiers: cloneDeriskTiers(),
}

export const DEFAULT_PARAMS: SimulationParams = {
  startingBalance: 10_000,
  riskMode: 'percent',
  riskPercent: 1,
  riskFixedUsd: 100,
  winRate: 50,
  rewardRisk: 2,
  tradeCount: 200,
  runCount: 1_000,
  feesEnabled: false,
  feeUnit: 'r',
  feeValue: 0.05,
  propFirmEnabled: false,
  profitTargetPct: 10,
  maxTotalDrawdownPct: 10,
  maxDailyDrawdownPct: 5,
  tradesPerDay: 5,
  seed: DEFAULT_SEED,
  ruinDrawdownPct: 50,
  ...DERISK_DEFAULTS,
  deriskTiers: cloneDeriskTiers(),
}

export const PRESETS: Record<
  PresetId,
  { label: string; description: string; params: Omit<SimulationParams, 'seed'> }
> = {
  'conservative-swing': {
    label: 'Conservative Swing',
    description: 'Lower risk, higher reward-to-risk, fewer trades.',
    params: {
      startingBalance: 10_000,
      riskMode: 'percent',
      riskPercent: 0.5,
      riskFixedUsd: 50,
      winRate: 45,
      rewardRisk: 2.5,
      tradeCount: 200,
      runCount: 1_000,
      feesEnabled: true,
      feeUnit: 'r',
      feeValue: 0.05,
      propFirmEnabled: false,
      profitTargetPct: 10,
      maxTotalDrawdownPct: 10,
      maxDailyDrawdownPct: 5,
      tradesPerDay: 4,
      ruinDrawdownPct: 50,
      deriskEnabled: false,
      deriskTiers: cloneDeriskTiers(),
    },
  },
  'aggressive-scalper': {
    label: 'Aggressive Scalper',
    description: 'Higher win rate, tighter R:R, more trades and more risk.',
    params: {
      startingBalance: 10_000,
      riskMode: 'percent',
      riskPercent: 2,
      riskFixedUsd: 200,
      winRate: 55,
      rewardRisk: 1.2,
      tradeCount: 500,
      runCount: 1_000,
      feesEnabled: true,
      feeUnit: 'r',
      feeValue: 0.08,
      propFirmEnabled: false,
      profitTargetPct: 10,
      maxTotalDrawdownPct: 10,
      maxDailyDrawdownPct: 5,
      tradesPerDay: 12,
      ruinDrawdownPct: 50,
      deriskEnabled: false,
      deriskTiers: cloneDeriskTiers(),
    },
  },
  'prop-firm-challenge': {
    label: 'Prop Firm Challenge',
    description: 'Challenge-style profit target with total and daily loss limits.',
    params: {
      startingBalance: 100_000,
      riskMode: 'percent',
      riskPercent: 1,
      riskFixedUsd: 1_000,
      winRate: 50,
      rewardRisk: 2,
      tradeCount: 200,
      runCount: 2_000,
      feesEnabled: true,
      feeUnit: 'r',
      feeValue: 0.05,
      propFirmEnabled: true,
      profitTargetPct: 10,
      maxTotalDrawdownPct: 10,
      maxDailyDrawdownPct: 5,
      tradesPerDay: 5,
      ruinDrawdownPct: 10,
      deriskEnabled: false,
      deriskTiers: cloneDeriskTiers(),
    },
  },
}

export const SENSITIVITY_RISK_LEVELS = [0.5, 1, 1.5, 2, 3, 5] as const

export const TRADE_COUNT_MIN = 50
export const TRADE_COUNT_MAX = 1_000
export const RUN_COUNT_MIN = 500
export const RUN_COUNT_MAX = 5_000
export const SAMPLE_PATH_COUNT = 20
