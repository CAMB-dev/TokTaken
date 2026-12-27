import type {
  OrganizationLeaderboardSortBy,
  PublicLeaderboardSortBy,
  PublicLeaderboardStackedBucket,
  PublicLeaderboardStackedSeriesItem,
} from '@toktaken/shared'
import type { ChartXTick, ChartYTick } from '~/lib/overview-charts'
import { computeNiceYAxis } from '~/lib/chart-geometry'
import {
  formatAxisCount,
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

export type StackedLeaderboardSortBy = PublicLeaderboardSortBy | OrganizationLeaderboardSortBy

export interface StackedChartSegmentInput {
  key: string
  totalTokens: number
  estimatedCostUsd?: number
  turnCount: number
  reasoningTokens: number
}

export interface StackedChartPointInput {
  bucketStart: string
  label: string
  totalTokens: number
  estimatedCostUsd?: number
  turnCount: number
  reasoningTokens: number
  segments: StackedChartSegmentInput[]
}

export interface StackedChartSeriesInput {
  bucket: PublicLeaderboardStackedBucket
  series: PublicLeaderboardStackedSeriesItem[]
  points: StackedChartPointInput[]
}

export type StackedScaleMode = 'linear' | 'log'

export const STACKED_SERIES_OTHER_KEY = '__other__'

export const STACKED_SERIES_COLORS = [
  'var(--ds-series-1)',
  'var(--ds-series-2)',
  'var(--ds-series-3)',
  'var(--ds-series-4)',
  'var(--ds-series-5)',
  'var(--ds-series-6)',
  'var(--ds-series-7)',
  'var(--ds-series-8)',
] as const

export const STACKED_OTHER_SWATCH_BG =
  'repeating-linear-gradient(-45deg, var(--md-sys-color-surface-container-highest) 0 2px, var(--md-sys-color-outline-variant) 2px 3.5px)'

export const STACKED_CHART_HEIGHT = 272
export const STACKED_CHART_PAD = { top: 14, right: 12, bottom: 28, left: 54 } as const

export interface SeriesVisualMeta {
  key: string
  label: string
  color: string
  isOther: boolean
  index: number
}

export interface StackedBarSegmentRect {
  key: string
  label: string
  isOther: boolean
  color: string
  value: number
  share: number
  y: number
  height: number
  isTopmost: boolean
}

export interface StackedBarColumn {
  index: number
  bucketStart: string
  label: string
  slotLeft: number
  slotWidth: number
  x: number
  cx: number
  topY: number
  totalHeight: number
  totalValue: number
  point: StackedChartPointInput
  segments: StackedBarSegmentRect[]
}

export interface StackedBarsGeometry {
  baseline: number
  plotLeft: number
  plotWidth: number
  barWidth: number
  slotWidth: number
  yTicks: ChartYTick[]
  xTicks: ChartXTick[]
  columns: StackedBarColumn[]
}

export interface StackedTooltipSegmentRow {
  key: string
  label: string
  isOther: boolean
  color: string
  formattedValue: string
  formattedShare: string
}

export function buildSeriesVisualMap(
  series: readonly PublicLeaderboardStackedSeriesItem[]
): Map<string, SeriesVisualMeta> {
  const map = new Map<string, SeriesVisualMeta>()
  let colorIdx = 0
  for (const [index, item] of series.entries()) {
    const isOther = Boolean(item.isOther || item.key === STACKED_SERIES_OTHER_KEY)
    const color = isOther
      ? 'var(--md-sys-color-surface-container-highest)'
      : (STACKED_SERIES_COLORS[colorIdx % STACKED_SERIES_COLORS.length] ?? 'var(--ds-series-1)')
    if (!isOther) colorIdx += 1
    map.set(item.key, { key: item.key, label: item.label, color, isOther, index })
  }
  return map
}

export function readStackedSegmentValue(
  item: Pick<StackedChartSegmentInput, 'totalTokens' | 'estimatedCostUsd' | 'turnCount' | 'reasoningTokens'>,
  sortBy: StackedLeaderboardSortBy
): number {
  if (sortBy === 'cost') return Math.max(0, item.estimatedCostUsd ?? 0)
  if (sortBy === 'turns') return Math.max(0, item.turnCount)
  if (sortBy === 'reasoningTokens') return Math.max(0, item.reasoningTokens)
  return Math.max(0, item.totalTokens)
}

export function formatStackedMetricValue(value: number, sortBy: StackedLeaderboardSortBy): string {
  if (sortBy === 'cost') return formatUsd(value)
  if (sortBy === 'turns') return `${formatExactNumber(value)} 轮`
  return formatCompactTokens(value)
}

function formatStackedAxisTick(value: number, sortBy: StackedLeaderboardSortBy): string {
  if (sortBy !== 'cost') return formatAxisCount(value)
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  if (safe === 0) return '$0'
  if (safe < 1) return `$${Number(safe.toFixed(2))}`
  if (safe < 100) return `$${Number(safe.toFixed(1))}`
  return `$${formatAxisCount(safe)}`
}

export function formatStackedAxisLabel(
  label: string,
  bucket: PublicLeaderboardStackedBucket
): string {
  if (bucket === '1h') {
    return label.length >= 16 ? label.slice(11, 16) : label
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(label)
  if (!match) return label
  return `${Number(match[2])}月${Number(match[3])}日`
}

export function formatStackedTooltipHeading(
  label: string,
  bucket: PublicLeaderboardStackedBucket
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}))?/.exec(label)
  if (!match) return label
  const dateText = `${Number(match[2])}月${Number(match[3])}日`
  if (bucket === '1h' && match[4]) return `${dateText} ${match[4]}`
  if (bucket === '1w') return `${dateText} 周起`
  return dateText
}

export function stackedChartCaption(
  dimension: 'model' | 'harness',
  bucket: PublicLeaderboardStackedBucket,
  sortBy: StackedLeaderboardSortBy
): string {
  const entity = dimension === 'model' ? '模型' : 'Harness '
  const period = bucket === '1h' ? '按小时' : bucket === '1w' ? '按周' : '按天'
  if (sortBy === 'cost') return `${entity}预估金额分布（${period}）`
  if (sortBy === 'turns') return `${entity}对话轮次分布（${period}）`
  if (sortBy === 'reasoningTokens') return `${entity}思考 Token 分布（${period}）`
  if (sortBy === 'cacheHitRate') {
    return `${entity}用量分布（${period}）· 柱状图展示 Token 用量分布`
  }
  return `${entity}用量分布（${period}）`
}

/** 绘制仅顶部两角圆角、底部贴齐基线的柱段路径。 */
export function buildTopRoundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 2
): string {
  const r = Math.max(0, Math.min(radius, width / 2, height))
  const right = x + width
  const bottom = y + height
  if (r <= 0.1) {
    return `M${x.toFixed(2)},${y.toFixed(2)}H${right.toFixed(2)}V${bottom.toFixed(2)}H${x.toFixed(2)}Z`
  }
  return [
    `M${x.toFixed(2)},${(y + r).toFixed(2)}`,
    `Q${x.toFixed(2)},${y.toFixed(2)} ${(x + r).toFixed(2)},${y.toFixed(2)}`,
    `H${(right - r).toFixed(2)}`,
    `Q${right.toFixed(2)},${y.toFixed(2)} ${right.toFixed(2)},${(y + r).toFixed(2)}`,
    `V${bottom.toFixed(2)}`,
    `H${x.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function buildEvenTickIndices(length: number, plotWidth: number): number[] {
  if (length <= 0) return []
  if (length === 1) return [0]
  const minSlotWidth = 68
  const maxTicks = Math.max(2, Math.min(length, Math.floor(plotWidth / minSlotWidth) + 1))
  if (length <= maxTicks) {
    return Array.from({ length }, (_, idx) => idx)
  }
  const step = Math.ceil((length - 1) / (maxTicks - 1))
  const indices: number[] = []
  for (let i = 0; i < length; i += step) {
    indices.push(i)
  }
  const last = length - 1
  const prev = indices[indices.length - 1]
  if (prev !== undefined && prev !== last) {
    if (last - prev >= Math.ceil(step * 0.55)) {
      indices.push(last)
    } else {
      indices[indices.length - 1] = last
    }
  }
  return indices
}

function buildLogYAxis(
  totals: readonly number[],
  baseline: number,
  plotHeight: number,
  sortBy: StackedLeaderboardSortBy
): { logTop: number; yTicks: ChartYTick[] } {
  const peak = totals.length ? Math.max(...totals) : 0
  if (sortBy === 'cost') {
    const scale = 100
    const scaledPeak = peak * scale
    const maxExp = Math.max(1, Math.ceil(Math.log10(Math.max(10, scaledPeak))))
    const logTop = Math.log10(10 ** maxExp + 1)
    const expStep = maxExp <= 4 ? 1 : 2
    const tickValues = [0]
    for (let exp = maxExp; exp >= 1; exp -= expStep) {
      tickValues.push(10 ** exp / scale)
    }
    tickValues.sort((a, b) => a - b)
    const yTicks: ChartYTick[] = tickValues.map((val) => {
      const ratio = val <= 0 ? 0 : Math.log10(val * scale + 1) / logTop
      return {
        y: baseline - ratio * plotHeight,
        label: formatStackedAxisTick(val, sortBy),
      }
    })
    return { logTop, yTicks }
  }

  const maxExp = Math.max(1, Math.ceil(Math.log10(Math.max(10, peak))))
  const logTop = Math.log10(10 ** maxExp + 1)
  const expStep = maxExp <= 4 ? 1 : maxExp <= 8 ? 2 : 3

  const tickValues = [0]
  for (let exp = maxExp; exp >= 1; exp -= expStep) {
    tickValues.push(10 ** exp)
  }
  tickValues.sort((a, b) => a - b)

  const yTicks: ChartYTick[] = tickValues.map((val) => {
    const ratio = val <= 0 ? 0 : Math.log10(val + 1) / logTop
    return {
      y: baseline - ratio * plotHeight,
      label: formatStackedAxisTick(val, sortBy),
    }
  })

  return { logTop, yTicks }
}

export function buildStackedBarsGeometry(options: {
  data: StackedChartSeriesInput
  sortBy: StackedLeaderboardSortBy
  scaleMode: StackedScaleMode
  width: number
  height: number
}): StackedBarsGeometry {
  const { data, sortBy, scaleMode, width, height } = options
  const baseline = height - STACKED_CHART_PAD.bottom
  const plotHeight = Math.max(1, baseline - STACKED_CHART_PAD.top)
  const plotLeft = STACKED_CHART_PAD.left + 8
  const plotWidth = Math.max(0, width - plotLeft - STACKED_CHART_PAD.right)

  const count = Math.max(data.points.length, 1)
  const slotWidth = plotWidth / count
  const gap = Math.max(2, Math.min(14, slotWidth * 0.24))
  const barWidth = Math.max(3, Math.min(54, slotWidth - gap))

  const visualMap = buildSeriesVisualMap(data.series)
  const totals = data.points.map((pt) => readStackedSegmentValue(pt, sortBy))

  let yTicks: ChartYTick[]
  let computeBarHeight: (total: number) => number

  if (scaleMode === 'log') {
    const logAxis = buildLogYAxis(totals, baseline, plotHeight, sortBy)
    const logScale = sortBy === 'cost' ? 100 : 1
    yTicks = logAxis.yTicks
    computeBarHeight = (total) =>
      total > 0 ? Math.max(2, (Math.log10(total * logScale + 1) / logAxis.logTop) * plotHeight) : 0
  } else {
    const linearAxis = computeNiceYAxis(totals, {
      kind: 'bar',
      minYAxisMax: sortBy === 'cost' ? 0.04 : 4,
    })
    yTicks = linearAxis.ticks.map((val) => ({
      y: baseline - (val / linearAxis.top) * plotHeight,
      label: formatStackedAxisTick(val, sortBy),
    }))
    computeBarHeight = (total) =>
      total > 0 ? Math.max(2, (total / linearAxis.top) * plotHeight) : 0
  }

  const columns: StackedBarColumn[] = data.points.map((point, index) => {
    const slotLeft = plotLeft + index * slotWidth
    const x = slotLeft + (slotWidth - barWidth) / 2
    const cx = slotLeft + slotWidth / 2
    const totalValue = totals[index] ?? 0
    const totalHeight = computeBarHeight(totalValue)

    // Bottom-to-top stacking by series rank (#1 anchors the bottom)
    const activeSegments = point.segments
      .map((seg) => ({
        seg,
        value: readStackedSegmentValue(seg, sortBy),
      }))
      .filter((entry) => entry.value > 0)

    let cursorY = baseline
    const segments: StackedBarSegmentRect[] = activeSegments.map((entry, segIdx) => {
      const share = totalValue > 0 ? entry.value / totalValue : 0
      const isTopmost = segIdx === activeSegments.length - 1
      const rawHeight = totalHeight * share
      const segY = isTopmost ? baseline - totalHeight : cursorY - rawHeight
      const segHeight = Math.max(0, cursorY - segY)
      cursorY = segY

      const meta = visualMap.get(entry.seg.key)
      return {
        key: entry.seg.key,
        label: meta?.label ?? entry.seg.key,
        isOther: meta?.isOther ?? entry.seg.key === STACKED_SERIES_OTHER_KEY,
        color: meta?.color ?? 'var(--ds-series-1)',
        value: entry.value,
        share,
        y: segY,
        height: segHeight,
        isTopmost,
      }
    })

    return {
      index,
      bucketStart: point.bucketStart,
      label: point.label,
      slotLeft,
      slotWidth,
      x,
      cx,
      topY: baseline - totalHeight,
      totalHeight,
      totalValue,
      point,
      segments,
    }
  })

  const tickIndices = buildEvenTickIndices(columns.length, plotWidth)
  const xTicks: ChartXTick[] = tickIndices.flatMap((idx) => {
    const col = columns[idx]
    if (!col) return []
    return [
      {
        x: col.cx,
        label: formatStackedAxisLabel(col.label, data.bucket),
        anchor: 'middle',
      },
    ]
  })

  return {
    baseline,
    plotLeft,
    plotWidth,
    barWidth,
    slotWidth,
    yTicks,
    xTicks,
    columns,
  }
}

export function buildStackedTooltipRows(
  column: StackedBarColumn,
  sortBy: StackedLeaderboardSortBy
): StackedTooltipSegmentRow[] {
  return [...column.segments]
    .sort((a, b) => {
      if (a.isOther !== b.isOther) return a.isOther ? 1 : -1
      return b.value - a.value
    })
    .map((seg) => ({
      key: seg.key,
      label: seg.label,
      isOther: seg.isOther,
      color: seg.color,
      formattedValue: formatStackedMetricValue(seg.value, sortBy),
      formattedShare: formatPercent(seg.share),
    }))
}
