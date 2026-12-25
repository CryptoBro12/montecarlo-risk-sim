import { formatSeed } from '../lib/format'

interface HeaderProps {
  seed: number
  running: boolean
  onReroll: () => void
}

export function Header({ seed, running, onReroll }: HeaderProps) {
  return (
    <header className="border-b border-line/80 bg-navy-900/80 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal">
            @CryptoGramIA · Risk Lab
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ice sm:text-3xl">
            Monte Carlo Risk & Drawdown Simulator
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-mist">
            Stress-test win rate, reward-to-risk, and position sizing across thousands of randomized
            equity paths before you put capital on the line.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-line bg-navy-950 px-3 py-2">
            <p className="text-[10px] uppercase tracking-[0.16em] text-mist">Seed</p>
            <p className="font-mono text-sm text-ice">{formatSeed(seed)}</p>
          </div>
          <button
            type="button"
            onClick={onReroll}
            className="rounded-lg bg-teal px-4 py-2.5 text-sm font-semibold text-navy-950 transition hover:bg-teal/90"
          >
            Re-roll Seed
          </button>
          <span className="text-xs text-mist">{running ? 'Recalculating…' : 'Live'}</span>
        </div>
      </div>
    </header>
  )
}
