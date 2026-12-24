import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import {
  formatBucketTick,
  formatCompactTokens,
  formatDurationMs,
} from '~/lib/telemetry-format'

export const TREND_CHART_VIEW_W = 760
export const TREND_CHART_VIEW_H = 264
export const TREND_CHART_PAD = { top: 18, right: 48, bottom: 34, left: 54 } as const
export const TREND_CHART_PLOT_W = TREND_CHART_VIEW_W - TREND_CHART_PAD.left - TREND_CHART_PAD.right
export const TREND_CHART_PLOT_H = TREND_CHART_VIEW_H - TREND_CHART_PAD.top - TREND_CHART_PAD.bottom

export interface TrendBarGeometry {
  idx: number
  cx: number
  x: number
  slotX: number
  segments: Array<{ y: number; h: number; fill: string }>
  reqY: number
  reqH: number
  latencyY: number | null
  ttftY: number | null
}

export interface TrendChartGeometry {
  slotWidth: number
  barWidth: number
  yTicks: Array<{ y: number; primaryLabel: string; secondaryLabel: string }>
  xTicks: Array<{ idx: number; x: number; label: string }>
  bars: TrendBarGeometry[]
  latencyPath: string
  ttftPath: string
}

function buildLinePath(bars: TrendBarGeometry[], key: 'latencyY' | 'ttftY'): string {
  const segments: string[] = []
  let drawing = false
  for (const item of bars) {
    const y = item[key]
    if (y === null) {
      drawing = false
      continue
    }
    segments.push(`${drawing ? 'L' : 'M'}${item.cx.toFixed(1)},${y.toFixed(1)}`)
    drawing = true
  }
  return segments.join(' ')
}

export function buildTrendChartGeometry(
  points: TelemetryTimeSeriesPoint[],
  bucket: TimeBucketInterval,
  mode: 'tokens' | 'requests'
): TrendChartGeometry {
  const count = points.length
  const slotWidth = TREND_CHART_PLOT_W / Math.max(count, 1)
  const barWidth = Math.max(3, Math.min(28, slotWidth * 0.64))

  const rawMaxPrimary =
    mode === 'tokens'
      ? Math.max(
          ...points.map((p) => p.inputTokens + p.cacheReadTokens + p.cacheWriteTokens + p.outputTokens),
          0
        )
      : Math.max(...points.map((p) => p.requestCount ?? p.eventCount), 0)
  const maxPrimary = rawMaxPrimary > 0 ? rawMaxPrimary * 1.12 : 1

  const rawMaxLatency = Math.max(...points.flatMap((p) => [p.avgLatencyMs ?? 0, p.avgTtftMs ?? 0]), 0)
  const maxLatency = rawMaxLatency > 0 ? rawMaxLatency * 1.15 : 1000

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    y: TREND_CHART_PAD.top + TREND_CHART_PLOT_H * (1 - ratio),
    primaryLabel:
      mode === 'tokens'
        ? formatCompactTokens(maxPrimary * ratio)
        : formatCompactTokens(Math.round(maxPrimary * ratio)),
    secondaryLabel: formatDurationMs(maxLatency * ratio),
  }))

  const base = TREND_CHART_PAD.top + TREND_CHART_PLOT_H
  const scale = TREND_CHART_PLOT_H / maxPrimary

  const bars: TrendBarGeometry[] = points.map((point, idx) => {
    const cx = TREND_CHART_PAD.left + slotWidth * (idx + 0.5)
    const hInput = point.inputTokens * scale
    const hCacheRead = point.cacheReadTokens * scale
    const hCacheWrite = point.cacheWriteTokens * scale
    const hOutput = point.outputTokens * scale
    const hReq = (point.requestCount ?? point.eventCount) * scale

    return {
      idx,
      cx,
      x: cx - barWidth / 2,
      slotX: TREND_CHART_PAD.left + slotWidth * idx,
      segments: [
        { y: base - hInput, h: hInput, fill: 'var(--chart-1)' },
        { y: base - hInput - hCacheRead, h: hCacheRead, fill: 'var(--chart-2)' },
        { y: base - hInput - hCacheRead - hCacheWrite, h: hCacheWrite, fill: 'var(--chart-4)' },
        { y: base - hInput - hCacheRead - hCacheWrite - hOutput, h: hOutput, fill: 'var(--chart-3)' },
      ],
      reqY: base - hReq,
      reqH: hReq,
      latencyY:
        point.avgLatencyMs !== null
          ? base - (point.avgLatencyMs / maxLatency) * TREND_CHART_PLOT_H
          : null,
      ttftY:
        point.avgTtftMs !== null && point.avgTtftMs !== undefined
          ? base - (point.avgTtftMs / maxLatency) * TREND_CHART_PLOT_H
          : null,
    }
  })

  const step = Math.max(1, Math.ceil(count / 6))
  const xTicks = points
    .map((point, idx) => ({ point, idx }))
    .filter(({ idx }) => idx === 0 || idx === count - 1 || idx % step === 0)
    .map(({ point, idx }) => ({
      idx,
      x: TREND_CHART_PAD.left + slotWidth * (idx + 0.5),
      label: formatBucketTick(point.bucketStart, bucket),
    }))

  return {
    slotWidth,
    barWidth,
    yTicks,
    xTicks,
    bars,
    latencyPath: buildLinePath(bars, 'latencyY'),
    ttftPath: buildLinePath(bars, 'ttftY'),
  }
}
