import { formatPct, formatProb, formatR, formatUsd } from '../lib/format'
import type { SimulationResult } from '../types'
import { Tooltip } from './Tooltip'

interface KpiCardsProps {
  result: SimulationResult
}

function Card({
  label,
  value,
  tooltip,
  tone = 'neutral',
}: {
  label: string
  value: string
  tooltip: string
  tone?: 'neutral' | 'gain' | 'loss' | 'warn'
}) {
  const valueClass =
    tone === 'gain' ? 'text-gain' : tone === 'loss' ? 'text-loss' : tone === 'warn' ? 'text-warn' : 'text-ice'

  return (
    <article className="relative min-w-0 overflow-visible rounded-2xl border border-line bg-navy-900/90 p-4">
      <div className="flex items-center text-[11px] font-semibold uppercase tracking-[0.14em] text-mist">
        {label}
        <Tooltip label={`${label} help`}>{tooltip}</Tooltip>
      </div>
      <p className={`mt-2 font-mono text-2xl font-medium tracking-tight ${valueClass}`}>{value}</p>
    </article>
  )
}

export function KpiCards({ result }: KpiCardsProps) {
  const expectancyTone = result.expectancyR > 0 ? 'gain' : result.expectancyR < 0 ? 'loss' : 'neutral'
  const profitTone = result.profitProbability >= 0.55 ? 'gain' : result.profitProbability >= 0.45 ? 'warn' : 'loss'
  const ruinTone = result.ruinProbability >= 0.1 ? 'loss' : result.ruinProbability >= 0.02 ? 'warn' : 'gain'

  return (
    <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        label="Expectancy"
        value={`${formatR(result.expectancyR)} · ${formatUsd(result.expectancyUsd, true)}`}
        tooltip="Average result per trade in R and in dollars at the initial risk size. Positive expectancy is necessary, but it does not guarantee a smooth equity curve."
        tone={expectancyTone}
      />
      <Card
        label="Median final equity"
        value={formatUsd(result.medianFinalEquity)}
        tooltip="The middle outcome after all simulated trades. Half of the Monte Carlo paths finish above this equity, and half finish below it."
        tone={result.medianReturnPct >= 0 ? 'gain' : 'loss'}
      />
      <Card
        label="Profitable paths"
        value={formatProb(result.profitProbability)}
        tooltip="Share of simulations that finish above the starting balance. A high win rate can still produce a modest profit probability if losers are large."
        tone={profitTone}
      />
      <Card
        label="Risk of ruin"
        value={formatProb(result.ruinProbability)}
        tooltip="Share of paths whose equity is wiped out. This is stricter than a drawdown breach: the account can no longer place another trade."
        tone={ruinTone}
      />
      <Card
        label="Median max drawdown"
        value={formatPct(result.medianMaxDrawdown * 100)}
        tooltip="Typical worst peak-to-trough decline across paths. Use this to judge whether the strategy's ordinary pain is livable."
        tone={result.medianMaxDrawdown >= 0.25 ? 'warn' : 'neutral'}
      />
      <Card
        label="95th pct. drawdown"
        value={formatPct(result.p95MaxDrawdown * 100)}
        tooltip="A harsh but plausible drawdown: 95% of paths stay at or below this peak-to-trough decline. Size risk so this number is survivable."
        tone={result.p95MaxDrawdown >= 0.4 ? 'loss' : 'warn'}
      />
      <Card
        label="DD breach probability"
        value={formatProb(result.breachProbability)}
        tooltip={`Share of paths that hit the ${result.breachThresholdPct}% drawdown threshold. In challenge mode this threshold is the max total drawdown.`}
        tone={result.breachProbability >= 0.25 ? 'loss' : result.breachProbability >= 0.1 ? 'warn' : 'gain'}
      />
      {result.passProbability !== null ? (
        <Card
          label="Challenge pass rate"
          value={formatProb(result.passProbability)}
          tooltip="Share of paths that reach the profit target before breaching the total or daily drawdown limit. Incomplete paths neither passed nor failed within the trade horizon."
          tone={result.passProbability >= 0.5 ? 'gain' : result.passProbability >= 0.3 ? 'warn' : 'loss'}
        />
      ) : (
        <Card
          label="Losing streak (P95)"
          value={`${result.p95LosingStreak.toFixed(0)} trades`}
          tooltip="In 95% of simulations, the longest consecutive losing streak is at or below this length. Plan psychology and risk for streaks at least this long."
        />
      )}
    </section>
  )
}
