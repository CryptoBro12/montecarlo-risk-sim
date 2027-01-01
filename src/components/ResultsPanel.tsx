import { downloadShareCard } from '../lib/shareCard'
import type { SimulationResult } from '../types'
import { DeriskComparison } from './DeriskComparison'
import { EquityFanChart } from './EquityFanChart'
import { HistogramChart } from './HistogramChart'
import { KpiCards } from './KpiCards'
import { SensitivityTable } from './SensitivityTable'

interface ResultsPanelProps {
  result: SimulationResult | null
  running: boolean
  error: string | null
}

export function ResultsPanel({ result, running, error }: ResultsPanelProps) {
  if (error) {
    return (
      <div className="rounded-2xl border border-loss/40 bg-navy-900 p-6 text-sm text-loss">
        Simulation error: {error}
      </div>
    )
  }

  if (!result) {
    return (
      <div className="rounded-2xl border border-line bg-navy-900 p-6 text-sm text-mist">
        Running the first Monte Carlo batch…
      </div>
    )
  }

  return (
    <div className={`grid min-w-0 grid-cols-1 gap-4 ${running ? 'opacity-80' : ''}`}>
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-mist">
          {result.params.runCount.toLocaleString('en-US')} paths · {result.params.tradeCount} trades ·{' '}
          {result.elapsedMs.toFixed(0)} ms
          {result.incompleteProbability !== null
            ? ` · unfinished challenges ${ (result.incompleteProbability * 100).toFixed(1) }%`
            : ''}
        </p>
        <button
          type="button"
          onClick={() => {
            void downloadShareCard(result)
          }}
          className="w-full rounded-lg border border-teal/50 bg-navy-850 px-4 py-2 text-sm font-semibold text-teal transition hover:bg-teal hover:text-navy-950 sm:w-auto"
        >
          Download Share Card (PNG)
        </button>
      </div>

      <KpiCards result={result} />
      {result.comparison ? (
        <DeriskComparison comparison={result.comparison} propFirmEnabled={result.params.propFirmEnabled} />
      ) : null}
      <EquityFanChart result={result} />
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <HistogramChart
          title="Max Drawdown Distribution"
          subtitle="Peak-to-trough decline observed on each Monte Carlo path."
          bins={result.maxDrawdownHistogram}
          accent="#38bdf8"
        />
        <HistogramChart
          title="Losing Streak Distribution"
          subtitle="Longest consecutive losing streak on each path."
          bins={result.losingStreakHistogram}
          accent="#818cf8"
        />
      </div>
      <SensitivityTable rows={result.sensitivity} />
    </div>
  )
}
