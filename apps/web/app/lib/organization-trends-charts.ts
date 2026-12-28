import type {
  OrganizationTrendsStackDimension,
  OrganizationTrendsStackedPoint,
  OrganizationTrendsStackedSeries,
  OrganizationTrendsStackedSeriesItem,
  OrganizationTrendsStackMetric,
  OrganizationTrendsWeeklyPoint,
} from '@toktaken/shared'
import type { ChartPoint2D } from '~/lib/chart-geometry'
import type { ChartXTick, ChartYTick, OverviewChartTooltipRow } from '~/lib/overview-charts'
import { buildCurveCommands, computeNiceYAxis } from '~/lib/chart-geometry'
import { formatAxisUsd } from '~/lib/overview-charts'
import {
  formatAgentDurationMs,
  formatAxisCount,
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
  formatReasoningEffortLabel,
  formatUsd,
} from '~/lib/telemetry-format'

export type OrganizationTrendsScaleMode = 'linear' | 'share' | 'log'
export type OrganizationTrendsAdoptionTab = 'activeMembers' | 'perCapitaTokens' | 'perCapitaDuration'
export type OrganizationTrendsEfficiencyTab = 'costSavings' | 'cacheHitRate' | 'reasoningShare'
export type OrganizationTrendsLineMode =
  | OrganizationTrendsAdoptionTab
  | OrganizationTrendsEfficiencyTab

export const ORG_TRENDS_OTHER_KEY = '__other__'

export const ORG_TRENDS_SERIES_COLORS = [
  'var(--ds-series-1)',
  'var(--ds-series-2)',
  'var(--ds-series-3)',
  'var(--ds-series-4)',
  'var(--ds-series-5)',
  'var(--ds-series-6)',
  'var(--ds-series-7)',
  'var(--ds-series-8)',
] as const

export const ORG_TRENDS_OTHER_SWATCH_BG =
  'repeating-linear-gradient(-45deg, var(--md-sys-color-surface-container-highest) 0 2px, var(--md-sys-color-outline-variant) 2px 3.5px)'

export const ORG_TRENDS_STACK_PLOT_HEIGHT = 296
export const ORG_TRENDS_LINE_PLOT_HEIGHT = 272
export const ORG_TRENDS_STACK_PAD = { top: 14, right: 12, bottom: 28, left: 56 } as const
export const ORG_TRENDS_LINE_PAD = { top: 14, right: 16, bottom: 28, left: 56 } as const

export const ORG_TRENDS_STACK_METRIC_OPTIONS: ReadonlyArray<{
  value: OrganizationTrendsStackMetric
  label: string
}> = [
  { value: 'tokens', label: '总 Token' },
  { value: 'cost', label: '预估金额' },
  { value: 'turns', label: '对话轮次' },
]

export const ORG_TRENDS_SCALE_MODE_OPTIONS: ReadonlyArray<{
  value: OrganizationTrendsScaleMode
  label: string
}> = [
  { value: 'linear', label: '绝对量' },
  { value: 'share', label: '100% 份额' },
  { value: 'log', label: '对数' },
]

export interface OrgTrendsSeriesVisualMeta {
  key: string
  label: string
  color: string
  isOther: boolean
  index: number
}

export interface OrgTrendsBarSegmentRect {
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

export interface OrgTrendsBarColumn {
  index: number
  bucketStart: string
  startDate: string
  endDate: string
  slotLeft: number
  slotWidth: number
  x: number
  cx: number
  topY: number
  totalHeight: number
  totalValue: number
  point: OrganizationTrendsStackedPoint
  segments: OrgTrendsBarSegmentRect[]
}

export interface OrgTrendsStackedGeometry {
  baseline: number
  plotLeft: number
  plotWidth: number
  barWidth: number
  slotWidth: number
  referenceEndYear: number
  yTicks: ChartYTick[]
  xTicks: ChartXTick[]
  columns: OrgTrendsBarColumn[]
}

export interface OrgTrendsStackedTooltipRow {
  key: string
  label: string
  isOther: boolean
  color: string
  formattedValue: string
  formattedShare: string
}

export interface OrgTrendsLinePoint {
  index: number
  x: number
  y: number
  value: number | null
  point: OrganizationTrendsWeeklyPoint
}

export interface OrgTrendsLineGeometry {
  baseline: number
  startX: number
  spanX: number
  referenceEndYear: number
  primaryColor: string
  secondaryColor: string | null
  yTicks: ChartYTick[]
  xTicks: ChartXTick[]
  points: OrgTrendsLinePoint[]
  secondaryPoints: OrgTrendsLinePoint[]
}

export interface SegmentedSeriesPaths {
  linePath: string
  areaPath: string
  isolatedDots: Array<{ index: number; x: number; y: number }>
}

function parseIsoCalendarDate(
  dateStr: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr)
  if (!match) return null
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }
}

export function resolveReferenceEndYear(
  points: ReadonlyArray<{ endDate: string }>
): number {
  const last = points[points.length - 1]
  const parsed = last ? parseIsoCalendarDate(last.endDate) : null
  return parsed?.year ?? new Date().getFullYear()
}

export function formatWeeklyAxisTick(startDate: string, referenceEndYear: number): string {
  const parsed = parseIsoCalendarDate(startDate)
  if (!parsed) return startDate
  if (parsed.year !== referenceEndYear) {
    const yy = String(parsed.year).slice(-2)
    const mm = String(parsed.month).padStart(2, '0')
    const dd = String(parsed.day).padStart(2, '0')
    return `${yy}/${mm}/${dd}`
  }
  return `${parsed.month}月${parsed.day}日`
}

export function formatWeeklyRangeHeading(
  startDate: string,
  endDate: string,
  referenceEndYear: number
): string {
  const start = parseIsoCalendarDate(startDate)
  const end = parseIsoCalendarDate(endDate)
  if (!start || !end) return `${startDate} – ${endDate}`

  if (start.year === referenceEndYear && end.year === referenceEndYear) {
    return `${start.month}月${start.day}日 – ${end.month}月${end.day}日`
  }
  if (start.year === end.year) {
    return `${start.year}年${start.month}月${start.day}日 – ${end.month}月${end.day}日`
  }
  return `${start.year}年${start.month}月${start.day}日 – ${end.year}年${end.month}月${end.day}日`
}

export function resolveStackedItemLabel(
  item: Pick<OrganizationTrendsStackedSeriesItem, 'key' | 'label' | 'isOther'>,
  dimension: OrganizationTrendsStackDimension
): string {
  if (item.isOther || item.key === ORG_TRENDS_OTHER_KEY) {
    return item.label && item.label !== ORG_TRENDS_OTHER_KEY ? item.label : '其他'
  }
  if (dimension === 'reasoningEfforts') {
    const rawKey = item.key.trim().toLowerCase()
    if (item.label.trim().toLowerCase() === rawKey) {
      const cn = formatReasoningEffortLabel(rawKey)
      if (cn !== rawKey) {
        return rawKey === 'none' || rawKey === 'unknown' ? cn : `${cn} (${rawKey})`
      }
    }
  }
  return item.label
}

export function buildTrendsSeriesVisualMap(
  series: readonly OrganizationTrendsStackedSeriesItem[],
  dimension: OrganizationTrendsStackDimension
): Map<string, OrgTrendsSeriesVisualMeta> {
  const map = new Map<string, OrgTrendsSeriesVisualMeta>()
  let colorIdx = 0
  for (const [index, item] of series.entries()) {
    const isOther = Boolean(item.isOther || item.key === ORG_TRENDS_OTHER_KEY)
    const color = isOther
      ? 'var(--md-sys-color-surface-container-highest)'
      : (ORG_TRENDS_SERIES_COLORS[colorIdx % ORG_TRENDS_SERIES_COLORS.length] ??
        'var(--ds-series-1)')
    if (!isOther) colorIdx += 1
    map.set(item.key, {
      key: item.key,
      label: resolveStackedItemLabel(item, dimension),
      color,
      isOther,
      index,
    })
  }
  return map
}

export function readTrendsStackMetricValue(
  item: { totalTokens: number; estimatedCostUsd: number; turnCount: number },
  metric: OrganizationTrendsStackMetric
): number {
  if (metric === 'cost') return Math.max(0, item.estimatedCostUsd)
  if (metric === 'turns') return Math.max(0, item.turnCount)
  return Math.max(0, item.totalTokens)
}

export function formatTrendsStackMetricValue(
  value: number,
  metric: OrganizationTrendsStackMetric
): string {
  if (metric === 'cost') return formatUsd(value)
  if (metric === 'turns') return `${formatExactNumber(value)} 轮`
  return formatCompactTokens(value)
}

function readAxisStep(ticks: readonly number[]): number {
  if (ticks.length < 2) return 1
  return Math.abs((ticks[1] ?? 1) - (ticks[0] ?? 0)) || 1
}

function formatLogAxisTick(value: number, metric: OrganizationTrendsStackMetric): string {
  if (metric !== 'cost') return formatAxisCount(value)
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  if (safe === 0) return '$0'
  if (safe < 1) return `$${Number(safe.toFixed(2))}`
  if (safe < 100) return `$${Number(safe.toFixed(1))}`
  return `$${formatAxisCount(safe)}`
}

export function buildTopRoundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius = 2.5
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

function buildSparseWeeklyTickIndices(length: number, plotWidth: number): number[] {
  if (length <= 0) return []
  if (length === 1) return [0]
  const minSlotWidth = 86
  const maxTicks = Math.max(2, Math.min(8, Math.floor(plotWidth / minSlotWidth) + 1))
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
    if (last - prev >= Math.ceil(step * 0.58)) {
      indices.push(last)
    } else {
      indices[indices.length - 1] = last
    }
  }
  return indices
}

function resolveXTickAnchor(
  x: number,
  plotLeft: number,
  plotRight: number
): 'start' | 'middle' | 'end' {
  if (x - plotLeft < 24) return 'start'
  if (plotRight - x < 24) return 'end'
  return 'middle'
}

function buildLogYAxis(
  totals: readonly number[],
  baseline: number,
  plotHeight: number,
  metric: OrganizationTrendsStackMetric
): { logTop: number; yTicks: ChartYTick[] } {
  const peak = totals.length ? Math.max(...totals) : 0
  if (metric === 'cost') {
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
        label: formatLogAxisTick(val, metric),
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
      label: formatLogAxisTick(val, metric),
    }
  })

  return { logTop, yTicks }
}

export function buildOrgTrendsStackedGeometry(options: {
  data: OrganizationTrendsStackedSeries
  dimension: OrganizationTrendsStackDimension
  metric: OrganizationTrendsStackMetric
  scaleMode: OrganizationTrendsScaleMode
  width: number
  height: number
}): OrgTrendsStackedGeometry {
  const { data, dimension, metric, scaleMode, width, height } = options
  const baseline = height - ORG_TRENDS_STACK_PAD.bottom
  const plotHeight = Math.max(1, baseline - ORG_TRENDS_STACK_PAD.top)
  const plotLeft = ORG_TRENDS_STACK_PAD.left + 6
  const plotRight = Math.max(plotLeft, width - ORG_TRENDS_STACK_PAD.right)
  const plotWidth = Math.max(0, plotRight - plotLeft)
  const referenceEndYear = resolveReferenceEndYear(data.points)

  const count = Math.max(data.points.length, 1)
  const slotWidth = plotWidth / count
  const gap = slotWidth <= 6 ? 1 : Math.max(1.5, Math.min(8, slotWidth * 0.22))
  const barWidth = Math.max(2, Math.min(36, slotWidth - gap))

  const visualMap = buildTrendsSeriesVisualMap(data.series, dimension)
  const totals = data.points.map((pt) => readTrendsStackMetricValue(pt, metric))
  const peak = totals.length ? Math.max(...totals) : 0

  let yTicks: ChartYTick[]
  let computeBarHeight: (total: number) => number

  if (scaleMode === 'share') {
    yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: baseline - ratio * plotHeight,
      label: `${Math.round(ratio * 100)}%`,
    }))
    computeBarHeight = (total) => (total > 0 ? plotHeight : 0)
  } else if (scaleMode === 'log') {
    const logAxis = buildLogYAxis(totals, baseline, plotHeight, metric)
    const logScale = metric === 'cost' ? 100 : 1
    yTicks = logAxis.yTicks
    computeBarHeight = (total) =>
      total > 0 ? Math.max(2, (Math.log10(total * logScale + 1) / logAxis.logTop) * plotHeight) : 0
  } else {
    const linearAxis = computeNiceYAxis(totals, {
      kind: 'bar',
      minYAxisMax: metric === 'cost' ? (peak > 0 ? 0 : 0.04) : 4,
    })
    const step = readAxisStep(linearAxis.ticks)
    yTicks = linearAxis.ticks.map((val) => ({
      y: baseline - (val / linearAxis.top) * plotHeight,
      label: metric === 'cost' ? formatAxisUsd(val, step) : formatAxisCount(val),
    }))
    computeBarHeight = (total) =>
      total > 0 ? Math.max(2, (total / linearAxis.top) * plotHeight) : 0
  }

  const columns: OrgTrendsBarColumn[] = data.points.map((point, index) => {
    const slotLeft = plotLeft + index * slotWidth
    const x = slotLeft + (slotWidth - barWidth) / 2
    const cx = slotLeft + slotWidth / 2
    const totalValue = totals[index] ?? 0
    const totalHeight = computeBarHeight(totalValue)

    const activeSegments = point.segments
      .map((seg) => ({
        seg,
        value: readTrendsStackMetricValue(seg, metric),
      }))
      .filter((entry) => entry.value > 0)

    let cursorY = baseline
    const segments: OrgTrendsBarSegmentRect[] = activeSegments.map((entry, segIdx) => {
      const share = totalValue > 0 ? entry.value / totalValue : 0
      const isTopmost = segIdx === activeSegments.length - 1
      const rawHeight = totalHeight * share
      const segY = isTopmost ? baseline - totalHeight : cursorY - rawHeight
      const segHeight = Math.max(0, cursorY - segY)
      cursorY = segY

      const meta = visualMap.get(entry.seg.key)
      return {
        key: entry.seg.key,
        label: meta?.label ?? resolveStackedItemLabel({ key: entry.seg.key, label: entry.seg.key }, dimension),
        isOther: meta?.isOther ?? entry.seg.key === ORG_TRENDS_OTHER_KEY,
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
      startDate: point.startDate,
      endDate: point.endDate,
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

  const tickIndices = buildSparseWeeklyTickIndices(columns.length, plotWidth)
  const xTicks: ChartXTick[] = tickIndices.flatMap((idx) => {
    const col = columns[idx]
    if (!col) return []
    return [
      {
        x: col.cx,
        label: formatWeeklyAxisTick(col.startDate, referenceEndYear),
        anchor: resolveXTickAnchor(col.cx, plotLeft, plotRight),
      },
    ]
  })

  return {
    baseline,
    plotLeft,
    plotWidth,
    barWidth,
    slotWidth,
    referenceEndYear,
    yTicks,
    xTicks,
    columns,
  }
}

export function buildOrgTrendsStackedTooltipRows(
  column: OrgTrendsBarColumn,
  metric: OrganizationTrendsStackMetric
): OrgTrendsStackedTooltipRow[] {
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
      formattedValue: formatTrendsStackMetricValue(seg.value, metric),
      formattedShare: formatPercent(seg.share),
    }))
}

function formatAxisDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0'
  if (ms < 1000) return `${Math.round(ms)}ms`
  if (ms < 60_000) return `${Number((ms / 1000).toFixed(1))}s`
  if (ms < 3_600_000) {
    const mins = ms / 60_000
    return `${Number.isInteger(mins) ? mins : Number(mins.toFixed(1))}m`
  }
  const hours = ms / 3_600_000
  return `${Number.isInteger(hours) ? hours : Number(hours.toFixed(1))}h`
}

function computeNiceDurationAxis(values: readonly number[]): { top: number; ticks: number[] } {
  const finite = values.filter(Number.isFinite)
  const peakMs = finite.length ? Math.max(...finite) : 0
  if (peakMs > 0 && peakMs < 60_000) {
    const secAxis = computeNiceYAxis(
      finite.map((v) => v / 1000),
      { kind: 'line', minYAxisMax: 4 }
    )
    return {
      top: secAxis.top * 1000,
      ticks: secAxis.ticks.map((v) => v * 1000),
    }
  }
  if (peakMs < 3_600_000 * 2) {
    const minAxis = computeNiceYAxis(
      finite.map((v) => v / 60_000),
      { kind: 'line', minYAxisMax: 4 }
    )
    return {
      top: minAxis.top * 60_000,
      ticks: minAxis.ticks.map((v) => v * 60_000),
    }
  }
  const hourAxis = computeNiceYAxis(
    finite.map((v) => v / 3_600_000),
    { kind: 'line', minYAxisMax: 2 }
  )
  return {
    top: hourAxis.top * 3_600_000,
    ticks: hourAxis.ticks.map((v) => v * 3_600_000),
  }
}

function readLinePrimaryValue(
  pt: OrganizationTrendsWeeklyPoint,
  mode: OrganizationTrendsLineMode
): number | null {
  switch (mode) {
    case 'activeMembers':
      return Math.max(0, pt.activeMemberCount)
    case 'perCapitaTokens':
      return Math.max(0, pt.perCapitaTokens)
    case 'perCapitaDuration':
      return pt.perCapitaAgentDurationMs !== null ? Math.max(0, pt.perCapitaAgentDurationMs) : null
    case 'costSavings':
      return Math.max(0, pt.estimatedCostUsd)
    case 'cacheHitRate':
      return pt.cacheHitRate !== null ? Math.min(1, Math.max(0, pt.cacheHitRate)) : null
    case 'reasoningShare':
      return pt.reasoningShare !== null ? Math.min(1, Math.max(0, pt.reasoningShare)) : null
  }
}

function readLineSecondaryValue(
  pt: OrganizationTrendsWeeklyPoint,
  mode: OrganizationTrendsLineMode
): number | null {
  if (mode === 'costSavings') {
    return Math.max(0, pt.cacheSavingsUsd)
  }
  return null
}

export function buildOrgTrendsLineGeometry(options: {
  points: readonly OrganizationTrendsWeeklyPoint[]
  mode: OrganizationTrendsLineMode
  width: number
  height: number
}): OrgTrendsLineGeometry {
  const { points: rawPoints, mode, width, height } = options
  const baseline = height - ORG_TRENDS_LINE_PAD.bottom
  const plotHeight = Math.max(1, baseline - ORG_TRENDS_LINE_PAD.top)
  const plotLeft = ORG_TRENDS_LINE_PAD.left
  const plotRight = Math.max(plotLeft, width - ORG_TRENDS_LINE_PAD.right)
  const plotWidth = Math.max(0, plotRight - plotLeft)
  const referenceEndYear = resolveReferenceEndYear(rawPoints)

  const primaryColor = mode === 'reasoningShare' ? 'var(--chart-5)' : 'var(--ds-series-1)'
  const secondaryColor = mode === 'costSavings' ? 'var(--chart-4)' : null

  const primaryValues = rawPoints.map((pt) => readLinePrimaryValue(pt, mode))
  const secondaryValues =
    mode === 'costSavings' ? rawPoints.map((pt) => readLineSecondaryValue(pt, mode)) : []

  const nonNullValues = [
    ...primaryValues.filter((v): v is number => v !== null),
    ...secondaryValues.filter((v): v is number => v !== null),
  ]

  let axisTop: number
  let yTicks: ChartYTick[]

  if (mode === 'cacheHitRate' || mode === 'reasoningShare') {
    axisTop = 1
    yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: baseline - ratio * plotHeight,
      label: `${Math.round(ratio * 100)}%`,
    }))
  } else if (mode === 'perCapitaDuration') {
    const durAxis = computeNiceDurationAxis(nonNullValues)
    axisTop = Math.max(1, durAxis.top)
    yTicks = durAxis.ticks.map((val) => ({
      y: baseline - (val / axisTop) * plotHeight,
      label: formatAxisDurationMs(val),
    }))
  } else if (mode === 'costSavings') {
    const peak = nonNullValues.length ? Math.max(...nonNullValues) : 0
    const usdAxis = computeNiceYAxis(nonNullValues, {
      kind: 'line',
      minYAxisMax: peak > 0 ? 0 : 0.04,
    })
    axisTop = Math.max(1e-9, usdAxis.top)
    const step = readAxisStep(usdAxis.ticks)
    yTicks = usdAxis.ticks.map((val) => ({
      y: baseline - (val / axisTop) * plotHeight,
      label: formatAxisUsd(val, step),
    }))
  } else {
    const countAxis = computeNiceYAxis(nonNullValues, {
      kind: 'line',
      minYAxisMax: 4,
    })
    axisTop = Math.max(1, countAxis.top)
    yTicks = countAxis.ticks.map((val) => ({
      y: baseline - (val / axisTop) * plotHeight,
      label: formatAxisCount(val),
    }))
  }

  const insetX = Math.min(16, plotWidth * 0.03)
  const startX = plotLeft + insetX
  const spanX = Math.max(0, plotWidth - insetX * 2)
  const toX = (index: number) =>
    rawPoints.length <= 1
      ? plotLeft + plotWidth / 2
      : startX + (spanX * index) / (rawPoints.length - 1)
  const toY = (value: number) => baseline - (value / axisTop) * plotHeight

  const points: OrgTrendsLinePoint[] = rawPoints.map((point, index) => {
    const value = primaryValues[index] ?? null
    return {
      index,
      x: toX(index),
      y: value !== null ? toY(value) : baseline,
      value,
      point,
    }
  })

  const secondaryPoints: OrgTrendsLinePoint[] =
    mode === 'costSavings'
      ? rawPoints.map((point, index) => {
          const value = secondaryValues[index] ?? null
          return {
            index,
            x: toX(index),
            y: value !== null ? toY(value) : baseline,
            value,
            point,
          }
        })
      : []

  const tickIndices = buildSparseWeeklyTickIndices(points.length, plotWidth)
  const xTicks: ChartXTick[] = tickIndices.flatMap((idx) => {
    const pt = points[idx]
    if (!pt) return []
    return [
      {
        x: pt.x,
        label: formatWeeklyAxisTick(pt.point.startDate, referenceEndYear),
        anchor: resolveXTickAnchor(pt.x, plotLeft, plotRight),
      },
    ]
  })

  return {
    baseline,
    startX,
    spanX,
    referenceEndYear,
    primaryColor,
    secondaryColor,
    yTicks,
    xTicks,
    points,
    secondaryPoints,
  }
}

export function buildSegmentedCurvePaths(
  xs: readonly number[],
  ys: readonly number[],
  defined: readonly boolean[],
  baseline: number
): SegmentedSeriesPaths {
  const count = Math.min(xs.length, ys.length, defined.length)
  const lineParts: string[] = []
  const areaParts: string[] = []
  const isolatedDots: Array<{ index: number; x: number; y: number }> = []

  let runCoords: ChartPoint2D[] = []
  let runIndices: number[] = []

  const flush = () => {
    if (runCoords.length === 1) {
      const pt = runCoords[0]!
      isolatedDots.push({ index: runIndices[0]!, x: pt[0], y: pt[1] })
    } else if (runCoords.length >= 2) {
      const segLine = buildCurveCommands(runCoords, true).join('')
      const firstX = runCoords[0]![0]
      const lastX = runCoords[runCoords.length - 1]![0]
      lineParts.push(segLine)
      areaParts.push(
        `${segLine} L${lastX.toFixed(2)},${baseline.toFixed(2)} L${firstX.toFixed(2)},${baseline.toFixed(2)} Z`
      )
    }
    runCoords = []
    runIndices = []
  }

  for (let i = 0; i < count; i += 1) {
    if (defined[i]) {
      runCoords.push([xs[i]!, ys[i]!])
      runIndices.push(i)
    } else {
      flush()
    }
  }
  flush()

  return {
    linePath: lineParts.join(' '),
    areaPath: areaParts.join(' '),
    isolatedDots,
  }
}

export function buildOrgTrendsLineTooltipRows(
  point: OrganizationTrendsWeeklyPoint,
  mode: OrganizationTrendsLineMode,
  memberCount = 0
): OverviewChartTooltipRow[] {
  switch (mode) {
    case 'activeMembers': {
      const rows: OverviewChartTooltipRow[] = [
        {
          label: '活跃成员',
          value: `${formatExactNumber(point.activeMemberCount)} 人`,
          color: 'var(--ds-series-1)',
        },
      ]
      if (memberCount > 0) {
        rows.push({
          label: '成员活跃率',
          value: formatPercent(point.activeMemberCount / memberCount),
          muted: true,
        })
      }
      rows.push({
        label: '当周轮次',
        value: `${formatExactNumber(point.turnCount)} 轮`,
        muted: true,
      })
      return rows
    }
    case 'perCapitaTokens':
      return [
        {
          label: '人均周 Token',
          value: point.activeMemberCount > 0 ? formatCompactTokens(point.perCapitaTokens) : '—',
          color: 'var(--ds-series-1)',
        },
        {
          label: '当周总 Token',
          value: formatCompactTokens(point.totalTokens),
          muted: true,
        },
        {
          label: '活跃成员',
          value: `${formatExactNumber(point.activeMemberCount)} 人`,
          muted: true,
        },
      ]
    case 'perCapitaDuration':
      return [
        {
          label: '人均运行时长',
          value: formatAgentDurationMs(point.perCapitaAgentDurationMs),
          color: 'var(--ds-series-1)',
        },
        {
          label: '总有效时长',
          value:
            point.activeTurnDurationMemberCount > 0
              ? formatAgentDurationMs(point.totalTurnDurationMs)
              : '—',
          muted: true,
        },
        {
          label: '计入成员',
          value: `${formatExactNumber(point.activeTurnDurationMemberCount)} 人`,
          muted: true,
        },
      ]
    case 'costSavings':
      return [
        {
          label: '预估花费',
          value: formatUsd(point.estimatedCostUsd),
          color: 'var(--ds-series-1)',
        },
        {
          label: '缓存节省',
          value: formatUsd(point.cacheSavingsUsd),
          color: 'var(--chart-4)',
        },
        {
          label: '单轮均价 $/Turn',
          value: point.avgCostPerTurnUsd !== null ? formatUsd(point.avgCostPerTurnUsd) : '—',
          muted: true,
        },
      ]
    case 'cacheHitRate':
      return [
        {
          label: '缓存命中率',
          value: point.cacheHitRate !== null ? formatPercent(point.cacheHitRate) : '—',
          color: 'var(--ds-series-1)',
        },
        {
          label: '缓存读取',
          value: formatCompactTokens(point.cacheReadTokens),
          muted: true,
        },
        {
          label: '未命中输入',
          value: formatCompactTokens(point.inputTokens),
          muted: true,
        },
      ]
    case 'reasoningShare':
      return [
        {
          label: '思考 Token 占比',
          value: point.reasoningShare !== null ? formatPercent(point.reasoningShare) : '—',
          color: 'var(--chart-5)',
        },
        {
          label: '思考 Token',
          value: formatCompactTokens(point.reasoningTokens),
          muted: true,
        },
        {
          label: '总输出 Token',
          value: formatCompactTokens(point.normalOutputTokens + point.reasoningTokens),
          muted: true,
        },
      ]
  }
}
