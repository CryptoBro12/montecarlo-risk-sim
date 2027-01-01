import { useMemo, useState } from 'react'
import { ControlPanel } from './components/ControlPanel'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { ResultsPanel } from './components/ResultsPanel'
import { randomSeed } from './engine/rng'
import { useSimulation } from './hooks/useSimulation'
import { DEFAULT_PARAMS, PRESETS, cloneDeriskTiers } from './lib/presets'
import type { PresetId, SimulationParams } from './types'

export default function App() {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS)
  const stableParams = useMemo(() => params, [params])
  const { result, running, error } = useSimulation(stableParams)

  const patch = (next: Partial<SimulationParams>) => {
    setParams((current) => {
      const merged = { ...current, ...next }
      return {
        ...merged,
        startingBalance: Number.isFinite(merged.startingBalance) ? merged.startingBalance : current.startingBalance,
        riskPercent: Number.isFinite(merged.riskPercent) ? merged.riskPercent : current.riskPercent,
        riskFixedUsd: Number.isFinite(merged.riskFixedUsd) ? merged.riskFixedUsd : current.riskFixedUsd,
        winRate: Number.isFinite(merged.winRate) ? merged.winRate : current.winRate,
        rewardRisk: Number.isFinite(merged.rewardRisk) ? merged.rewardRisk : current.rewardRisk,
        tradeCount: Number.isFinite(merged.tradeCount) ? merged.tradeCount : current.tradeCount,
        runCount: Number.isFinite(merged.runCount) ? merged.runCount : current.runCount,
        feeValue: Number.isFinite(merged.feeValue) ? merged.feeValue : current.feeValue,
        profitTargetPct: Number.isFinite(merged.profitTargetPct) ? merged.profitTargetPct : current.profitTargetPct,
        maxTotalDrawdownPct: Number.isFinite(merged.maxTotalDrawdownPct)
          ? merged.maxTotalDrawdownPct
          : current.maxTotalDrawdownPct,
        maxDailyDrawdownPct: Number.isFinite(merged.maxDailyDrawdownPct)
          ? merged.maxDailyDrawdownPct
          : current.maxDailyDrawdownPct,
        tradesPerDay: Number.isFinite(merged.tradesPerDay) ? merged.tradesPerDay : current.tradesPerDay,
        ruinDrawdownPct: Number.isFinite(merged.ruinDrawdownPct) ? merged.ruinDrawdownPct : current.ruinDrawdownPct,
      }
    })
  }

  const applyPreset = (id: PresetId) => {
    setParams((current) => ({
      ...PRESETS[id].params,
      seed: current.seed,
      deriskTiers: cloneDeriskTiers(PRESETS[id].params.deriskTiers),
    }))
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header seed={params.seed} running={running} onReroll={() => patch({ seed: randomSeed() })} />
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 px-4 py-5 lg:grid-cols-[340px_minmax(0,1fr)] sm:px-6">
        <div className="min-w-0">
          <ControlPanel params={params} onChange={patch} onPreset={applyPreset} />
        </div>
        <div className="min-w-0">
          <ResultsPanel result={result} running={running} error={error} />
        </div>
      </main>
      <Footer />
    </div>
  )
}
