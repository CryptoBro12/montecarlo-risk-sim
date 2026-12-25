import type { HistogramBin } from '../types'

interface HistogramChartProps {
  title: string
  subtitle: string
  bins: HistogramBin[]
  accent?: string
}

export function HistogramChart({ title, subtitle, bins, accent = '#38bdf8' }: HistogramChartProps) {
  const width = 520
  const height = 240
  const pad = { top: 16, right: 12, bottom: 42, left: 36 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const maxCount = Math.max(1, ...bins.map((bin) => bin.count))
  const barW = bins.length > 0 ? innerW / bins.length : innerW

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-navy-900/90 p-4 sm:p-5">
      <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-ice">{title}</h2>
      <p className="mb-3 text-xs text-mist">{subtitle}</p>
      <p className="mb-2 text-[11px] text-mist md:hidden">Swipe horizontally to inspect the full chart.</p>
      <div className="max-w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[420px] md:min-w-0" role="img" aria-label={title}>
        {bins.map((bin, index) => {
          const h = (bin.count / maxCount) * innerH
          const x = pad.left + index * barW + 3
          const y = pad.top + innerH - h
          return (
            <g key={`${bin.label}-${index}`}>
              <rect x={x} y={y} width={Math.max(2, barW - 6)} height={h} rx="3" fill={accent} opacity="0.85" />
              <text
                x={x + (barW - 6) / 2}
                y={height - 16}
                textAnchor="middle"
                fill="#93a4c3"
                fontSize="11"
                transform={`rotate(-28 ${x + (barW - 6) / 2} ${height - 16})`}
              >
                {bin.label}
              </text>
            </g>
          )
        })}
      </svg>
      </div>
    </section>
  )
}
