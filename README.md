# Monte Carlo Risk & Drawdown Simulator

**Live Beta:** [https://cryptobro12.github.io/montecarlo-risk-sim/](https://cryptobro12.github.io/montecarlo-risk-sim/)

Institutional-style, client-side Monte Carlo lab for crypto, forex, and prop-firm traders. Configure a strategy, run thousands of randomized equity paths in the browser, and inspect expectancy, drawdowns, ruin risk, and challenge pass rates.

**For educational and simulation purposes only. Not financial advice.**

## Features

- Strategy and risk control panel with presets: Conservative Swing, Aggressive Scalper, and Prop Firm Challenge
- Risk per trade as a percent of current equity or a fixed USD amount
- Win rate, reward-to-risk, trade horizon, and Monte Carlo run count
- Optional fees/slippage in R or percent of equity
- Optional prop-firm challenge mode: profit target, max total drawdown, max daily drawdown, and trades per day
- Optional drawdown de-risking: up to three tiers that cut risk per trade after a peak-to-trough decline, with a same-seed comparison against full-size trading
- Live recalculation and a **Re-roll Seed** control for fresh random paths
- KPI cards with beginner-friendly tooltips
- Equity-curve fan chart (P10–P90, P25–P75, median, sample paths, challenge reference lines)
- Max-drawdown and losing-streak distributions
- Risk-of-ruin sensitivity table across 0.5%, 1%, 1.5%, 2%, 3%, and 5% risk
- 1200×675 PNG share card for posting results

All simulation work runs locally in the browser. There is no backend and no account data leaves the page.

## Methodology

Each Monte Carlo run is an independent sequence of trades:

1. A trade wins with probability equal to the configured win rate; otherwise it loses.
2. A winner returns `+R:R` and a loser returns `-1R`.
3. Optional fees are subtracted from that R multiple (percent fees are converted to R using current equity and current risk).
4. Position size is either a fixed USD amount or a percent of **current** equity, so percent-risk paths compound.
5. Optional drawdown de-risking can scale that size. Before each trade the engine measures peak-to-trough drawdown from the running equity high and applies the deepest matching tier, for example `DD ≥ 5% → 0.50×` and `DD ≥ 10% → 0.25×`. Full size returns as soon as drawdown recovers below the first enabled tier, including when equity prints a new high. Fees quoted in R or percent of equity are computed from the scaled risk, so a smaller position pays a smaller R-fee in dollars and the same percent-of-equity cost.
6. Equity cannot fall below zero. A path is ruined if it can no longer fund another trade.

Reported statistics:

- **Expectancy (R / USD):** closed-form average result per trade, `winRate × R:R − (1 − winRate) − fees`.
- **Equity fan:** at every trade index, the engine records P10, P25, P50, P75, and P90 equity across runs.
- **Max drawdown:** worst peak-to-trough decline on a path. The dashboard shows the median and 95th percentile of that distribution.
- **Risk of ruin:** share of paths whose equity is wiped out.
- **Drawdown breach:** share of paths whose peak-to-trough decline reaches the ruin threshold (or the challenge max total drawdown when prop mode is on).
- **Challenge pass rate:** share of paths that reach the profit target **before** a static total-drawdown breach or a daily-drawdown breach. Daily drawdown is measured from equity at the start of each simulated day.
- **Sensitivity table:** the same win rate and R:R, re-simulated at six percent-risk levels.
- **De-risking comparison:** when de-risking is on, the same seed is simulated again with full size on every trade. The dashboard compares median max drawdown, P95 max drawdown, risk of ruin, median final equity, and challenge pass rate when prop mode is on.

The closed-form expectancy figures stay based on the unscaled R distribution. De-risking changes later position size, not the win/loss sequence. The RNG stream remains seed-deterministic: enabling the rule does not consume extra random draws.

The model assumes independent trades, a constant win rate, and a constant reward-to-risk ratio. Real markets have serial correlation, regime shifts, variable R, and execution gaps. Treat the output as a sizing and psychology stress test.

The default seed is reproducible. **Re-roll Seed** draws a new seed so you can inspect a fresh random ensemble without changing the strategy inputs.

## Local development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm test
npm run dev
```

The dev server prints a local URL (typically `http://localhost:5173`).

Production build:

```bash
npm run build
npm run preview
```

`npm run build` writes a static site to `dist/`.

## GitHub Pages deployment

This app is a static Vite build and is configured with `base: './'` so hashed JS, CSS, and font assets resolve correctly under the project-page subpath `https://cryptobro12.github.io/montecarlo-risk-sim/`.

Pushes to `main` run `.github/workflows/deploy-pages.yml`. The workflow installs dependencies, runs the unit tests, builds the production site, and publishes `dist/` with GitHub Pages Actions. You can also start the same workflow from the Actions tab with **Run workflow**.

The live beta is served at [https://cryptobro12.github.io/montecarlo-risk-sim/](https://cryptobro12.github.io/montecarlo-risk-sim/).

## Progress Log

### v0.2.0-beta (2027-01-01)

- Optional drawdown de-risking with up to three size-cut tiers.
- Same-seed comparison of results with de-risking on versus off.
- Share-card support for the active de-risking tiers.
- Unit tests covering seed stability, drawdown reduction, tier validation, fixed-USD scaling, and prop-firm mode.

### v0.1.1-beta (2026-12-26)

- Automated GitHub Pages deployment for the live interactive beta.
- Public progress log in this README.

### v0.1.0-beta (2026-12-25)

Initial open-source release:

- Seeded Monte Carlo engine with 16 unit tests
- Institutional dark-mode dashboard
- Equity curve fan chart
- Drawdown and losing-streak histograms
- Prop Firm Challenge mode
- Risk-of-ruin sensitivity table
- 1200×675 PNG share card

## Next Up

- Variable R / R-multiple distributions, so winners and losers are no longer fixed at `+R:R` and `-1R`.
- Serial-correlation and streak regimes, so clustered wins or losses can be stress-tested instead of assuming independent trades.

## Disclaimer

For educational and simulation purposes only. Not financial advice. Simulated results are hypothetical and do not represent live trading performance.
