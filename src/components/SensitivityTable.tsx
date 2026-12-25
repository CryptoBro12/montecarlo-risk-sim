import { formatPct, formatProb, formatUsd } from '../lib/format'
import type { SensitivityRow } from '../types'

interface SensitivityTableProps {
  rows: SensitivityRow[]
}

const zoneClass: Record<SensitivityRow['zone'], string> = {
  safe: 'bg-gain/15 text-gain',
  caution: 'bg-warn/15 text-warn',
  danger: 'bg-loss/15 text-loss',
}

export function SensitivityTable({ rows }: SensitivityTableProps) {
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-navy-900/90 p-4 sm:p-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-ice">Risk-of-Ruin Sensitivity</h2>
      <p className="mb-4 text-xs text-mist">
        Same strategy, six risk-per-trade levels. Green is comparatively resilient, amber needs care, and red is a
        fragile sizing zone for this win rate and R:R.
      </p>
      <p className="mb-2 text-[11px] text-mist md:hidden">Swipe horizontally to inspect every column.</p>
      <div className="max-w-full overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.12em] text-mist">
            <tr className="border-b border-line">
              <th className="px-2 py-2 font-semibold">Risk / trade</th>
              <th className="px-2 py-2 font-semibold">Ruin</th>
              <th className="px-2 py-2 font-semibold">DD breach</th>
              <th className="px-2 py-2 font-semibold">Profitable</th>
              <th className="px-2 py-2 font-semibold">Median DD</th>
              <th className="px-2 py-2 font-semibold">P95 DD</th>
              <th className="px-2 py-2 font-semibold">Median equity</th>
              <th className="px-2 py-2 font-semibold">Zone</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.riskPercent} className="border-b border-line/70">
                <td className="px-2 py-2.5 font-mono text-ice">{row.riskPercent.toFixed(1)}%</td>
                <td className="px-2 py-2.5 font-mono">{formatProb(row.ruinProbability)}</td>
                <td className="px-2 py-2.5 font-mono">{formatProb(row.breachProbability)}</td>
                <td className="px-2 py-2.5 font-mono">{formatProb(row.profitProbability)}</td>
                <td className="px-2 py-2.5 font-mono">{formatPct(row.medianMaxDrawdown * 100)}</td>
                <td className="px-2 py-2.5 font-mono">{formatPct(row.p95MaxDrawdown * 100)}</td>
                <td className="px-2 py-2.5 font-mono">{formatUsd(row.medianFinalEquity)}</td>
                <td className="px-2 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${zoneClass[row.zone]}`}>
                    {row.zone}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
