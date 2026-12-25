import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import type { ChartPoint2D } from '~/lib/chart-geometry'
import { buildCurveCommands, computeNiceYAxis } from '~/lib/chart-geometry'
import {
  formatAxisCount,
  formatBucketTick,
  formatDurationMs,
  formatExactNumber,
} from '~/lib/telemetry-format'

export type TrendMetric = 'tokens' | 'requests' | 'latency'

export interface TrendSeries {
  label: string
  color: string
  read: (point: TelemetryTimeSeriesPoint) => number | null
}

/** 颜色绑定到指标本身，图表、图例、提示框与构成卡片共用同一组顺序。 */
export const TREND_SERIES: Record<TrendMetric, TrendSeries[]> = {
  tokens: [
    { label: '缓存读取', color: 'var(--chart-1)', read: (p) => p.cacheReadTokens },
    { label: '未命中输入', color: 'var(--chart-2)', read: (p) => p.inputTokens },
    { label: '输出', color: 'var(--chart-3)', read: (p) => p.outputTokens },
    { label: '缓存写入', color: 'var(--chart-4)', read: (p) => p.cacheWriteTokens },
  ],
  requests: [
    { label: '请求次数', color: 'var(--chart-1)', read: (p) => p.requestCount ?? p.eventCount },
  ],
  latency: [
    { label: '平均延迟', color: 'var(--chart-1)', read: (p) => p.avgLatencyMs },
    { label: '平均 TTFT', color: 'var(--chart-2)', read: (p) => p.avgTtftMs ?? null },
  ],
}

export function formatTrendValue(metric: TrendMetric, value: number | null): string {
  if (value === null) return '—'
  return metric === 'latency' ? formatDurationMs(value) : formatExactNumber(value)
}

export const TREND_PLOT_PAD = { top: 12, right: 4, bottom: 28, left: 56 } as const

interface TrendColumn {
  slotX: number
  cx: number
  segments: Array<{ y: number; height: number; color: string }>
}

interface TrendLine {
  color: string
  path: string
  /** 前后都缺数据的孤立读数画成圆点 */
  dots: ChartPoint2D[]
}

export interface TrendChartGeometry {
  slotWidth: number
  barWidth: number
  baseline: number
  yTicks: Array<{ y: number; label: string }>
  xTicks: Array<{ x: number; label: string }>
  columns: TrendColumn[]
  lines: TrendLine[]
}

function buildLine(points: Array<ChartPoint2D | null>, color: string): TrendLine {
  const line: TrendLine = { color, path: '', dots: [] }
  let run: ChartPoint2D[] = []
  const flush = () => {
    const only = run[0]
    if (run.length === 1 && only) line.dots.push(only)
    else if (run.length > 1) line.path += `${buildCurveCommands(run, true).join('')} `
    run = []
  }
  for (const point of points) {
    if (point) run.push(point)
    else flush()
  }
  flush()
  return line
}

export function buildTrendChart(options: {
  points: TelemetryTimeSeriesPoint[]
  bucket: TimeBucketInterval
  metric: TrendMetric
  width: number
  height: number
}): TrendChartGeometry {
  const { points, bucket, metric, width, height } = options
  const plotWidth = Math.max(0, width - TREND_PLOT_PAD.left - TREND_PLOT_PAD.right)
  const baseline = height - TREND_PLOT_PAD.bottom
  const plotHeight = baseline - TREND_PLOT_PAD.top
  const slotWidth = plotWidth / Math.max(points.length, 1)
  const isLine = metric === 'latency'
  const series = TREND_SERIES[metric]

  const peaks = points.map((point) => {
    const values = series.map((item) => item.read(point) ?? 0)
    return isLine ? Math.max(...values) : values.reduce((sum, value) => sum + value, 0)
  })
  const axis = computeNiceYAxis(peaks, { kind: isLine ? 'line' : 'bar', minYAxisMax: 4 })
  const toY = (value: number) => baseline - (value / axis.top) * plotHeight
  const toX = (index: number) => TREND_PLOT_PAD.left + slotWidth * (index + 0.5)

  const columns = points.map((point, index): TrendColumn => {
    let stacked = 0
    const segments = isLine
      ? []
      : series.map((item) => {
          const from = stacked
          stacked += item.read(point) ?? 0
          return { y: toY(stacked), height: toY(from) - toY(stacked), color: item.color }
        })
    return { slotX: TREND_PLOT_PAD.left + slotWidth * index, cx: toX(index), segments }
  })

  const lines = isLine
    ? series.map((item) =>
        buildLine(
          points.map((point, index): ChartPoint2D | null => {
            const value = item.read(point)
            return value === null ? null : [toX(index), toY(value)]
          }),
          item.color
        )
      )
    : []

  const labelWidth = bucket === '6h' ? 96 : 64
  const maxTicks = Math.min(8, Math.max(2, Math.floor(plotWidth / labelWidth)))
  // 固定步长取刻度，保证相邻标签代表的时间间隔一致
  const tickStep = Math.max(1, Math.ceil(points.length / maxTicks))
  const xTicks = points.flatMap((point, index) =>
    index % tickStep === 0
      ? [{ x: toX(index), label: formatBucketTick(point.bucketStart, bucket) }]
      : []
  )

  return {
    slotWidth,
    barWidth: Math.max(2, Math.min(28, slotWidth * 0.64)),
    baseline,
    yTicks: axis.ticks.map((value) => ({
      y: toY(value),
      label: isLine ? formatDurationMs(value) : formatAxisCount(value),
    })),
    xTicks,
    columns,
    lines,
  }
}
