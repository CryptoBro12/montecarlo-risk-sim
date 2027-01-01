import { formatPct, formatProb, formatUsd } from '../lib/format'
import type { DeriskComparison as DeriskComparisonData } from '../types'
import { Tooltip } from './Tooltip'

interface DeriskComparisonProps {
  comparison: DeriskComparisonData
  propFirmEnabled: boolean
}

function deltaLabel(withValue: number, withoutValue: number, kind: 'pct' | 'prob' | 'usd'): string {
  const delta = withValue - withoutValue
  if (kind === 'usd') {
    const sign = delta > 0 ? '+' : ''
    return `${sign}${formatUsd(delta)}`
  }
  if (kind === 'prob') {
    const points = delta * 100
    const sign = points > 0 ? '+' : ''
    return `${sign}${points.toFixed(1)} pp`
  }
  const points = delta * 100
  const sign = points > 0 ? '+' : ''
  return `${sign}${points.toFixed(1)} pp`
}

export function DeriskComparison({ comparison, propFirmEnabled }: DeriskComparisonProps) {
  const rows = [
    {
      label: 'Median max DD',
      tooltip: 'Typical worst peak-to-trough decline. Lower is usually easier to sit through.',
      withValue: formatPct(comparison.withDerisk.medianMaxDrawdown * 100),
      withoutValue: formatPct(comparison.withoutDerisk.medianMaxDrawdown * 100),
      delta: deltaLabel(comparison.withDerisk.medianMaxDrawdown, comparison.withoutDerisk.medianMaxDrawdown, 'pct'),
    },
    {
      label: 'P95 max DD',
      tooltip: 'A harsh but plausible drawdown: 95% of paths stay at or below this decline.',
      withValue: formatPct(comparison.withDerisk.p95MaxDrawdown * 100),
      withoutValue: formatPct(comparison.withoutDerisk.p95MaxDrawdown * 100),
      delta: deltaLabel(comparison.withDerisk.p95MaxDrawdown, comparison.withoutDerisk.p95MaxDrawdown, 'pct'),
    },
    {
      label: 'Risk of ruin',
      tooltip: 'Share of paths whose equity is wiped out and can no longer fund another trade.',
      withValue: formatProb(comparison.withDerisk.ruinProbability),
      withoutValue: formatProb(comparison.withoutDerisk.ruinProbability),
      delta: deltaLabel(comparison.withDerisk.ruinProbability, comparison.withoutDerisk.ruinProbability, 'prob'),
    },
    {
      label: 'Median final equity',
      tooltip: 'The middle ending balance. De-risking often trades some upside for a shallower equity hole.',
      withValue: formatUsd(comparison.withDerisk.medianFinalEquity),
      withoutValue: formatUsd(comparison.withoutDerisk.medianFinalEquity),
      delta: deltaLabel(comparison.withDerisk.medianFinalEquity, comparison.withoutDerisk.medianFinalEquity, 'usd'),
    },
  ]

  if (propFirmEnabled) {
    rows.push({
      label: 'Challenge pass rate',
      tooltip: 'Share of paths that hit the profit target before a total or daily loss-limit breach.',
      withValue: formatProb(comparison.withDerisk.passProbability ?? 0),
      withoutValue: formatProb(comparison.withoutDerisk.passProbability ?? 0),
      delta: deltaLabel(
        comparison.withDerisk.passProbability ?? 0,
        comparison.withoutDerisk.passProbability ?? 0,
        'prob',
      ),
    })
  }

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-navy-900/90 p-4 sm:p-5">
      <div className="mb-1 flex items-center text-sm font-semibold uppercase tracking-[0.16em] text-ice">
        De-Risking Comparison
        <Tooltip label="De-Risking Comparison help">
          Same seed, same trades, two sizing rules. The left column is the current de-risked run. The right column
          repeats the ensemble with full size on every trade so the trade-off is visible immediately.
        </Tooltip>
      </div>
      <p className="mb-4 text-xs text-mist">
        Identical random paths with de-risking on versus off. Use this to see how much drawdown you give up, and how
        much median equity you keep.
      </p>
      <p className="mb-2 text-[11px] text-mist md:hidden">Swipe horizontally to inspect every column.</p>
      <div className="max-w-full overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.12em] text-mist">
            <tr className="border-b border-line">
              <th className="px-2 py-2 font-semibold">Metric</th>
              <th className="px-2 py-2 font-semibold">With de-risking</th>
              <th className="px-2 py-2 font-semibold">Without</th>
              <th className="px-2 py-2 font-semibold">Difference</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-line/70">
                <td className="px-2 py-2.5 text-ice">
                  <span className="inline-flex items-center">
                    {row.label}
                    <Tooltip label={`${row.label} help`}>{row.tooltip}</Tooltip>
                  </span>
                </td>
                <td className="px-2 py-2.5 font-mono text-teal">{row.withValue}</td>
                <td className="px-2 py-2.5 font-mono">{row.withoutValue}</td>
                <td className="px-2 py-2.5 font-mono text-mist">{row.delta}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
