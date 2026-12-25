# Monte Carlo Risk & Drawdown Simulator

Institutional-style, client-side Monte Carlo lab for crypto, forex, and prop-firm traders. Configure a strategy, run thousands of randomized equity paths in the browser, and inspect expectancy, drawdowns, ruin risk, and challenge pass rates.

**For educational and simulation purposes only. Not financial advice.**

## Features

- Strategy and risk control panel with presets: Conservative Swing, Aggressive Scalper, and Prop Firm Challenge
- Risk per trade as a percent of current equity or a fixed USD amount
- Win rate, reward-to-risk, trade horizon, and Monte Carlo run count
- Optional fees/slippage in R or percent of equity
- Optional prop-firm challenge mode: profit target, max total drawdown, max daily drawdown, and trades per day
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
5. Equity cannot fall below zero. A path is ruined if it can no longer fund another trade.

Reported statistics:

- **Expectancy (R / USD):** closed-form average result per trade, `winRate × R:R − (1 − winRate) − fees`.
- **Equity fan:** at every trade index, the engine records P10, P25, P50, P75, and P90 equity across runs.
- **Max drawdown:** worst peak-to-trough decline on a path. The dashboard shows the median and 95th percentile of that distribution.
- **Risk of ruin:** share of paths whose equity is wiped out.
- **Drawdown breach:** share of paths whose peak-to-trough decline reaches the ruin threshold (or the challenge max total drawdown when prop mode is on).
- **Challenge pass rate:** share of paths that reach the profit target **before** a static total-drawdown breach or a daily-drawdown breach. Daily drawdown is measured from equity at the start of each simulated day.
- **Sensitivity table:** the same win rate and R:R, re-simulated at six percent-risk levels.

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

This app is a static Vite build and is configured with `base: './'` so it can be hosted from a project page such as `https://<user>.github.io/<repo>/`.

After you have reviewed the repository and are ready to publish:

1. Push `main` to GitHub.
2. In the repository settings, open **Pages**.
3. Set the source to **GitHub Actions**, or publish the `dist/` folder from a `gh-pages` branch.
4. Build with `npm run build` and upload the contents of `dist/`.

A minimal manual publish flow:

```bash
npm run build
# then publish the dist/ directory with your preferred GitHub Pages method
```

Do not enable Pages until you have reviewed the UI and methodology.

## Disclaimer

For educational and simulation purposes only. Not financial advice. Simulated results are hypothetical and do not represent live trading performance.
