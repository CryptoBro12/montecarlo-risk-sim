import { formatUsdCompact } from '../lib/format'
import type { SimulationResult } from '../types'

interface EquityFanChartProps {
  result: SimulationResult
}

function linePath(values: number[], x: (i: number) => number, y: (v: number) => number): string {
  return values.map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(2)} ${y(value).toFixed(2)}`).join(' ')
}

function bandPath(
  upper: number[],
  lower: number[],
  x: (i: number) => number,
  y: (v: number) => number,
): string {
  const top = upper.map((value, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(2)} ${y(value).toFixed(2)}`).join(' ')
  const bottom = [...lower]
    .reverse()
    .map((value, index) => `L ${x(lower.length - 1 - index).toFixed(2)} ${y(value).toFixed(2)}`)
    .join(' ')
  return `${top} ${bottom} Z`
}

export function EquityFanChart({ result }: EquityFanChartProps) {
  const { p10, p25, p50, p75, p90 } = result.equityBands
  const width = 860
  const height = 360
  const pad = { top: 18, right: 18, bottom: 36, left: 64 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const steps = Math.max(1, p50.length - 1)

  const extras: number[] = [result.params.startingBalance]
  if (result.params.propFirmEnabled) {
    extras.push(result.params.startingBalance * (1 + result.params.profitTargetPct / 100))
    extras.push(result.params.startingBalance * (1 - result.params.maxTotalDrawdownPct / 100))
  }

  const allValues = [...p10, ...p90, ...extras, ...result.samplePaths.flat()]
  const minY = Math.min(...allValues)
  const maxY = Math.max(...allValues)
  const span = Math.max(1, maxY - minY)
  const yMin = minY - span * 0.06
  const yMax = maxY + span * 0.08

  const x = (index: number) => pad.left + (index / steps) * innerW
  const y = (value: number) => pad.top + ((yMax - value) / (yMax - yMin)) * innerH

  const yTicks = 4
  const ticks = Array.from({ length: yTicks + 1 }, (_, i) => yMin + ((yMax - yMin) * i) / yTicks)

  return (
    <section className="min-w-0 rounded-2xl border border-line bg-navy-900/90 p-4 sm:p-5">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-ice">Equity Curve Fan</h2>
          <p className="text-xs text-mist">
            P10–P90 outer band, P25–P75 inner band, median path, and 20 sample runs.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-mist">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-4 rounded-sm bg-sky/30" /> P10–P90
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-4 rounded-sm bg-teal/40" /> P25–P75
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-0.5 w-4 bg-teal" /> Median
          </span>
          {result.params.propFirmEnabled ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-0.5 w-4 bg-gain" /> Target
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-0.5 w-4 bg-loss" /> Max DD
              </span>
            </>
          ) : null}
        </div>
      </div>
      <p className="mb-2 text-[11px] text-mist md:hidden">Swipe horizontally to inspect the full chart.</p>
      <div className="max-w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[640px] md:min-w-0" role="img" aria-label="Equity curve fan chart">
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="#243656"
                strokeDasharray="3 5"
              />
              <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" fill="#93a4c3" fontSize="12">
                {formatUsdCompact(tick)}
              </text>
            </g>
          ))}

          <path d={bandPath(p90, p10, x, y)} fill="rgba(56,189,248,0.16)" />
          <path d={bandPath(p75, p25, x, y)} fill="rgba(45,212,191,0.22)" />

          {result.samplePaths.map((path, index) => (
            <path
              key={index}
              d={linePath(path, x, y)}
              fill="none"
              stroke="rgba(232,238,249,0.16)"
              strokeWidth="1"
            />
          ))}

          <path d={linePath(p50, x, y)} fill="none" stroke="#2dd4bf" strokeWidth="2.4" />

          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(result.params.startingBalance)}
            y2={y(result.params.startingBalance)}
            stroke="#93a4c3"
            strokeDasharray="4 4"
          />
          {result.params.propFirmEnabled ? null : (
            <text
              x={width - pad.right}
              y={y(result.params.startingBalance) - 6}
              textAnchor="end"
              fill="#93a4c3"
              fontSize="11"
            >
              Start
            </text>
          )}

          {result.params.propFirmEnabled ? (
            <>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(result.params.startingBalance * (1 + result.params.profitTargetPct / 100))}
                y2={y(result.params.startingBalance * (1 + result.params.profitTargetPct / 100))}
                stroke="#34d399"
                strokeDasharray="5 4"
              />
              <text
                x={width - pad.right}
                y={y(result.params.startingBalance * (1 + result.params.profitTargetPct / 100)) - 6}
                textAnchor="end"
                fill="#34d399"
                fontSize="11"
              >
                Target +{result.params.profitTargetPct}%
              </text>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y(result.params.startingBalance * (1 - result.params.maxTotalDrawdownPct / 100))}
                y2={y(result.params.startingBalance * (1 - result.params.maxTotalDrawdownPct / 100))}
                stroke="#fb7185"
                strokeDasharray="5 4"
              />
              <text
                x={width - pad.right}
                y={y(result.params.startingBalance * (1 - result.params.maxTotalDrawdownPct / 100)) + 14}
                textAnchor="end"
                fill="#fb7185"
                fontSize="11"
              >
                Max DD −{result.params.maxTotalDrawdownPct}%
              </text>
            </>
          ) : null}

          <text x={pad.left} y={height - 10} fill="#93a4c3" fontSize="12">
            Trade 0
          </text>
          <text x={width - pad.right} y={height - 10} textAnchor="end" fill="#93a4c3" fontSize="12">
            Trade {result.params.tradeCount}
          </text>
        </svg>
      </div>
    </section>
  )
}
