import { formatPct, formatProb, formatR, formatUsd } from './format'
import type { SimulationResult } from '../types'

const WIDTH = 1200
const HEIGHT = 675

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawMiniFan(ctx: CanvasRenderingContext2D, result: SimulationResult, x: number, y: number, w: number, h: number) {
  const { p10, p50, p90 } = result.equityBands
  if (p50.length < 2) return
  const values = [...p10, ...p90]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = Math.max(1, max - min)
  const px = (i: number) => x + (i / (p50.length - 1)) * w
  const py = (v: number) => y + ((max + span * 0.08 - v) / (span * 1.16)) * h

  ctx.beginPath()
  p90.forEach((value, i) => {
    if (i === 0) ctx.moveTo(px(i), py(value))
    else ctx.lineTo(px(i), py(value))
  })
  for (let i = p10.length - 1; i >= 0; i -= 1) ctx.lineTo(px(i), py(p10[i]))
  ctx.closePath()
  ctx.fillStyle = 'rgba(56,189,248,0.22)'
  ctx.fill()

  ctx.beginPath()
  p50.forEach((value, i) => {
    if (i === 0) ctx.moveTo(px(i), py(value))
    else ctx.lineTo(px(i), py(value))
  })
  ctx.strokeStyle = '#2dd4bf'
  ctx.lineWidth = 2.5
  ctx.stroke()
}

export async function renderShareCard(result: SimulationResult): Promise<Blob> {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')

  ctx.fillStyle = '#070b14'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
  gradient.addColorStop(0, 'rgba(45,212,191,0.12)')
  gradient.addColorStop(1, 'rgba(56,189,248,0.05)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.fillStyle = '#2dd4bf'
  ctx.font = '600 16px "IBM Plex Sans", sans-serif'
  ctx.fillText('MONTE CARLO RISK & DRAWDOWN SIMULATOR', 48, 52)

  ctx.fillStyle = '#e8eef9'
  ctx.font = '600 34px "IBM Plex Sans", sans-serif'
  ctx.fillText('Strategy snapshot', 48, 96)

  const p = result.params
  const riskLabel = p.riskMode === 'percent' ? `${p.riskPercent.toFixed(2)}% equity` : `${formatUsd(p.riskFixedUsd)} fixed`

  const activeTiers = p.deriskEnabled ? p.deriskTiers.filter((tier) => tier.enabled) : []
  const deriskLabel =
    activeTiers.length > 0
      ? activeTiers.map((tier) => `${tier.drawdownPct}%→${tier.riskMultiplier.toFixed(2)}×`).join(' · ')
      : 'Off'

  const params = [
    ['Balance', formatUsd(p.startingBalance)],
    ['Risk / trade', riskLabel],
    ['Win rate', formatPct(p.winRate, 1)],
    ['Reward : risk', p.rewardRisk.toFixed(2)],
    ['Trades / runs', `${p.tradeCount} / ${p.runCount.toLocaleString('en-US')}`],
    ['Fees', p.feesEnabled ? `${p.feeValue}${p.feeUnit === 'r' ? 'R' : '%'}` : 'Off'],
  ]

  params.forEach((row, index) => {
    const col = index % 3
    const line = Math.floor(index / 3)
    const left = 48 + col * 236
    const top = 140 + line * 58
    ctx.fillStyle = '#93a4c3'
    ctx.font = '500 13px "IBM Plex Sans", sans-serif'
    ctx.fillText(row[0].toUpperCase(), left, top)
    ctx.fillStyle = '#e8eef9'
    ctx.font = '500 20px "IBM Plex Mono", monospace'
    ctx.fillText(row[1], left, top + 28, 220)
  })

  if (p.deriskEnabled) {
    ctx.fillStyle = '#93a4c3'
    ctx.font = '500 13px "IBM Plex Sans", sans-serif'
    ctx.fillText('DE-RISKING', 48, 248)
    ctx.fillStyle = '#e8eef9'
    ctx.font = '500 16px "IBM Plex Mono", monospace'
    ctx.fillText(deriskLabel, 148, 248, 560)
  }

  const survivalLabel = result.passProbability !== null ? 'Pass rate' : 'Survival'
  const survivalValue =
    result.passProbability !== null ? formatProb(result.passProbability) : formatProb(1 - result.ruinProbability)

  const metrics = [
    ['Expectancy', formatR(result.expectancyR)],
    ['Median return', formatPct(result.medianReturnPct)],
    ['P95 drawdown', formatPct(result.p95MaxDrawdown * 100)],
    [survivalLabel, survivalValue],
  ]

  const metricsTop = p.deriskEnabled ? 276 : 268
  metrics.forEach((metric, index) => {
    const left = 48 + index * 175
    roundRect(ctx, left, metricsTop, 163, 86, 12)
    ctx.fillStyle = '#10192b'
    ctx.fill()
    ctx.strokeStyle = '#243656'
    ctx.stroke()
    ctx.fillStyle = '#93a4c3'
    ctx.font = '500 12px "IBM Plex Sans", sans-serif'
    ctx.fillText(metric[0].toUpperCase(), left + 14, metricsTop + 26)
    ctx.fillStyle = '#e8eef9'
    ctx.font = '500 24px "IBM Plex Mono", monospace'
    ctx.fillText(metric[1], left + 14, metricsTop + 60)
  })

  roundRect(ctx, 760, 132, 392, 430, 16)
  ctx.fillStyle = '#0b1220'
  ctx.fill()
  ctx.strokeStyle = '#243656'
  ctx.stroke()
  ctx.fillStyle = '#93a4c3'
  ctx.font = '500 13px "IBM Plex Sans", sans-serif'
  ctx.fillText('EQUITY FAN  ·  P10–P90 + MEDIAN', 784, 162)
  drawMiniFan(ctx, result, 784, 184, 344, 340)

  ctx.fillStyle = '#93a4c3'
  ctx.font = '400 14px "IBM Plex Sans", sans-serif'
  ctx.fillText('For educational and simulation purposes only. Not financial advice.', 48, 628)
  ctx.fillStyle = '#2dd4bf'
  ctx.font = '500 14px "IBM Plex Sans", sans-serif'
  ctx.fillText('Monte Carlo Risk Simulator · @CryptoGramIA', 760, 628)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Unable to export PNG'))
    }, 'image/png')
  })
}

export async function downloadShareCard(result: SimulationResult): Promise<void> {
  const blob = await renderShareCard(result)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'monte-carlo-risk-share-card.png'
  link.click()
  URL.revokeObjectURL(url)
}
