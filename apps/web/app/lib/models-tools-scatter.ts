import type { PersonalHarnessModelPoint } from '@toktaken/shared'
import type { MenuSelectOption } from '~/components/common/MenuSelect.vue'
import type { OverviewChartTooltipRow } from '~/lib/overview-charts'
import { computeNiceYAxis } from '~/lib/chart-geometry'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatTokensPerSec,
  formatUsd,
} from '~/lib/telemetry-format'

export type ScatterAxisMetric =
  | 'totalTokens'
  | 'estimatedCostUsd'
  | 'totalDurationMs'
  | 'avgTurnDurationMs'
  | 'outputTokensPerSec'
  | 'cacheHitRate'
  | 'turnCount'

export type ScatterSizeMetric =
  | 'totalDurationMs'
  | 'totalTokens'
  | 'estimatedCostUsd'
  | 'turnCount'
  | 'fixed'

export type ScatterScaleMode = 'linear' | 'log'

export const SCATTER_AXIS_META: Readonly<
  Record<
    ScatterAxisMetric,
    { label: string; axisLabel: string; isPercent?: boolean; requiresPositiveDuration?: boolean }
  >
> = {
  totalTokens: { label: 'Token 用量', axisLabel: 'Token 用量' },
  estimatedCostUsd: { label: '预估额度', axisLabel: '预估额度 (USD)' },
  totalDurationMs: {
    label: '累计耗时',
    axisLabel: '累计耗时',
    requiresPositiveDuration: true,
  },
  avgTurnDurationMs: {
    label: '轮均耗时',
    axisLabel: '轮均耗时',
    requiresPositiveDuration: true,
  },
  outputTokensPerSec: {
    label: '模型速度',
    axisLabel: '模型速度 (tok/s)',
    requiresPositiveDuration: true,
  },
  cacheHitRate: { label: '缓存命中率', axisLabel: '缓存命中率', isPercent: true },
  turnCount: { label: '轮次数', axisLabel: '轮次数' },
}

export const SCATTER_AXIS_OPTIONS: ReadonlyArray<MenuSelectOption<ScatterAxisMetric>> = [
  { value: 'totalTokens', label: 'Token 用量' },
  { value: 'estimatedCostUsd', label: '预估额度' },
  { value: 'totalDurationMs', label: '累计耗时' },
  { value: 'avgTurnDurationMs', label: '轮均耗时' },
  { value: 'outputTokensPerSec', label: '模型速度' },
  { value: 'cacheHitRate', label: '缓存命中率' },
  { value: 'turnCount', label: '轮次数' },
]

export const SCATTER_SIZE_OPTIONS: ReadonlyArray<MenuSelectOption<ScatterSizeMetric>> = [
  { value: 'totalDurationMs', label: '累计耗时' },
  { value: 'totalTokens', label: 'Token 用量' },
  { value: 'estimatedCostUsd', label: '预估额度' },
  { value: 'turnCount', label: '轮次数' },
  { value: 'fixed', label: '固定大小' },
]

export const SCATTER_SCALE_OPTIONS: ReadonlyArray<MenuSelectOption<ScatterScaleMode>> = [
  { value: 'linear', label: '线性刻度' },
  { value: 'log', label: '对数刻度' },
]

const SERIES_COLORS = [
  'var(--ds-series-1)',
  'var(--ds-series-2)',
  'var(--ds-series-3)',
  'var(--ds-series-4)',
  'var(--ds-series-5)',
  'var(--ds-series-6)',
  'var(--ds-series-7)',
  'var(--ds-series-8)',
] as const

const DURATION_NICE_STEPS_MS = [
  1_000,
  2_000,
  5_000,
  10_000,
  15_000,
  30_000,
  60_000,
  120_000,
  300_000,
  600_000,
  900_000,
  1_800_000,
  3_600_000,
  7_200_000,
  14_400_000,
  21_600_000,
  43_200_000,
  86_400_000,
  172_800_000,
  432_000_000,
  864_000_000,
] as const

const MIN_BUBBLE_RADIUS = 6
const MAX_BUBBLE_RADIUS = 24
const FIXED_BUBBLE_RADIUS = 9
const MAX_MICRO_LABELS = 6

export interface HarnessLegendItem {
  harness: string
  color: string
  count: number
  totalTokens: number
}

export function buildHarnessLegend(
  points: readonly PersonalHarnessModelPoint[]
): HarnessLegendItem[] {
  const map = new Map<string, { count: number; totalTokens: number }>()
  for (const pt of points) {
    const prev = map.get(pt.harness)
    if (prev) {
      prev.count += 1
      prev.totalTokens += pt.totalTokens
    } else {
      map.set(pt.harness, { count: 1, totalTokens: pt.totalTokens })
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => {
      if (b[1].totalTokens !== a[1].totalTokens) return b[1].totalTokens - a[1].totalTokens
      return a[0].localeCompare(b[0])
    })
    .map(([harness, info], idx) => ({
      harness,
      color: SERIES_COLORS[idx % SERIES_COLORS.length]!,
      count: info.count,
      totalTokens: info.totalTokens,
    }))
}

export function readScatterAxisValue(
  point: PersonalHarnessModelPoint,
  metric: ScatterAxisMetric
): number | null {
  switch (metric) {
    case 'totalTokens':
      return point.totalTokens
    case 'estimatedCostUsd':
      return point.estimatedCostUsd
    case 'totalDurationMs':
      return point.totalDurationMs > 0 ? point.totalDurationMs : null
    case 'avgTurnDurationMs':
      return point.avgTurnDurationMs !== null && point.avgTurnDurationMs > 0
        ? point.avgTurnDurationMs
        : null
    case 'outputTokensPerSec':
      return point.outputTokensPerSec !== null && point.outputTokensPerSec > 0
        ? point.outputTokensPerSec
        : null
    case 'cacheHitRate':
      return point.inputTokens + point.cacheReadTokens > 0 ? point.cacheHitRate : null
    case 'turnCount':
      return point.turnCount
  }
}

export function readScatterSizeValue(
  point: PersonalHarnessModelPoint,
  metric: ScatterSizeMetric
): number {
  switch (metric) {
    case 'fixed':
      return 1
    case 'totalDurationMs':
      return Math.max(0, point.totalDurationMs)
    case 'totalTokens':
      return Math.max(0, point.totalTokens)
    case 'estimatedCostUsd':
      return Math.max(0, point.estimatedCostUsd)
    case 'turnCount':
      return Math.max(0, point.turnCount)
  }
}

function formatCompactUsdTick(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0'
  if (value >= 1000) return `$${formatCompactTokens(value)}`
  if (value >= 10) return `$${Math.round(value)}`
  if (value >= 1) return `$${Number(value.toFixed(1))}`
  if (value >= 0.01) return `$${Number(value.toFixed(2))}`
  return `$${Number(value.toFixed(3))}`
}

export function formatScatterTick(value: number, metric: ScatterAxisMetric): string {
  if (!Number.isFinite(value)) return '—'
  switch (metric) {
    case 'totalTokens':
    case 'turnCount':
      return value <= 0 ? '0' : formatCompactTokens(value)
    case 'estimatedCostUsd':
      return formatCompactUsdTick(value)
    case 'totalDurationMs':
      return value <= 0 ? '0s' : formatAgentDurationMs(value)
    case 'avgTurnDurationMs':
      return value <= 0 ? '0s' : formatDurationMs(value)
    case 'outputTokensPerSec':
      if (value <= 0) return '0'
      return value >= 10 ? String(Math.round(value)) : String(Number(value.toFixed(1)))
    case 'cacheHitRate':
      return `${Math.round(value * 100)}%`
  }
}

export function formatScatterValue(
  value: number | null,
  metric: ScatterAxisMetric | ScatterSizeMetric
): string {
  if (metric === 'fixed') return '固定大小'
  if (value === null || !Number.isFinite(value)) return '—'
  switch (metric) {
    case 'totalTokens':
      return `${formatCompactTokens(value)} Token`
    case 'estimatedCostUsd':
      return `${formatUsd(value)} USD`
    case 'totalDurationMs':
      return value > 0 ? formatAgentDurationMs(value) : '—'
    case 'avgTurnDurationMs':
      return value > 0 ? formatDurationMs(value) : '—'
    case 'outputTokensPerSec':
      return formatTokensPerSec(value)
    case 'cacheHitRate':
      return formatPercent(value)
    case 'turnCount':
      return `${formatExactNumber(value)} 轮`
  }
}

interface AxisScaleModel {
  mode: ScatterScaleMode
  min: number
  max: number
  ticks: number[]
  project: (value: number) => number // returns 0..1 normalized position
}

function buildDurationLinearScale(values: readonly number[]): AxisScaleModel {
  const peak = Math.max(...values, 1_000)
  const roughStep = peak / 4
  const step =
    DURATION_NICE_STEPS_MS.find((candidate) => candidate >= roughStep) ??
    DURATION_NICE_STEPS_MS[DURATION_NICE_STEPS_MS.length - 1]!
  const niceTop = Math.ceil((peak * 1.06) / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= niceTop + step * 0.25; v += step) {
    ticks.push(Math.round(v))
    if (ticks.length >= 6) break
  }
  const top = Math.max(niceTop, ticks[ticks.length - 1] ?? step)
  return {
    mode: 'linear',
    min: 0,
    max: top,
    ticks,
    project: (value) => Math.max(0, Math.min(1, value / top)),
  }
}

function buildLinearAxisScale(values: readonly number[], metric: ScatterAxisMetric): AxisScaleModel {
  if (metric === 'cacheHitRate') {
    return {
      mode: 'linear',
      min: 0,
      max: 1,
      ticks: [0, 0.25, 0.5, 0.75, 1],
      project: (value) => Math.max(0, Math.min(1, value)),
    }
  }
  if (metric === 'totalDurationMs' || metric === 'avgTurnDurationMs') {
    return buildDurationLinearScale(values)
  }

  const peak = values.length ? Math.max(...values) : 0
  const minYAxisMax = metric === 'estimatedCostUsd' ? 0.01 : 1
  const scaledPeak = peak > 0 ? peak * 1.08 : minYAxisMax
  const axis = computeNiceYAxis([scaledPeak], { kind: 'bar', minYAxisMax })
  const top = Math.max(axis.top, minYAxisMax)
  return {
    mode: 'linear',
    min: 0,
    max: top,
    ticks: axis.ticks,
    project: (value) => Math.max(0, Math.min(1, value / top)),
  }
}

function buildLogAxisScale(values: readonly number[], metric: ScatterAxisMetric): AxisScaleModel {
  if (SCATTER_AXIS_META[metric].isPercent) {
    return buildLinearAxisScale(values, metric)
  }
  const positives = values.filter((v) => Number.isFinite(v) && v > 0)
  if (positives.length === 0) {
    return buildLinearAxisScale(values, metric)
  }
  const minPos = Math.min(...positives)
  const maxPos = Math.max(...positives)
  let minExp = Math.floor(Math.log10(minPos))
  let maxExp = Math.ceil(Math.log10(maxPos))
  if (maxExp <= minExp) {
    minExp -= 1
    maxExp += 1
  }
  const minVal = 10 ** minExp
  const maxVal = 10 ** maxExp
  const decadeCount = maxExp - minExp

  const ticks: number[] = []
  for (let exp = minExp; exp <= maxExp; exp += 1) {
    const base = 10 ** exp
    ticks.push(base)
    if (decadeCount <= 2 && exp < maxExp) {
      ticks.push(base * 2, base * 5)
    }
  }
  const logMin = Math.log10(minVal)
  const logSpan = Math.max(1e-6, Math.log10(maxVal) - logMin)
  return {
    mode: 'log',
    min: minVal,
    max: maxVal,
    ticks,
    project: (value) => {
      const clamped = Math.max(minVal, Math.min(maxVal, value))
      return (Math.log10(clamped) - logMin) / logSpan
    },
  }
}

function buildAxisScale(
  values: readonly number[],
  metric: ScatterAxisMetric,
  scaleMode: ScatterScaleMode
): AxisScaleModel {
  return scaleMode === 'log'
    ? buildLogAxisScale(values, metric)
    : buildLinearAxisScale(values, metric)
}

export interface ScatterTickMark {
  value: number
  label: string
  pos: number
}

export interface ScatterBubbleItem {
  key: string
  point: PersonalHarnessModelPoint
  harnessColor: string
  xValue: number
  yValue: number
  sizeValue: number
  missingSizeSignal: boolean
  cx: number
  cy: number
  r: number
}

export interface ScatterMicroLabel {
  key: string
  text: string
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
}

export interface ScatterReferenceGuide {
  kind: 'unit_price_slope' | 'mean_crosshair'
  slopeLine?: { x1: number; y1: number; x2: number; y2: number; label: string; labelX: number; labelY: number }
  meanXLine?: { x: number; label: string }
  meanYLine?: { y: number; label: string }
}

export interface ScatterPlotGeometry {
  width: number
  height: number
  pad: { top: number; right: number; bottom: number; left: number }
  plotLeft: number
  plotRight: number
  plotTop: number
  plotBottom: number
  plotWidth: number
  plotHeight: number
  xTicks: ScatterTickMark[]
  yTicks: ScatterTickMark[]
  bubbles: ScatterBubbleItem[]
  labels: ScatterMicroLabel[]
  referenceGuide: ScatterReferenceGuide | null
  omittedCount: number
  effectiveXScale: ScatterScaleMode
  effectiveYScale: ScatterScaleMode
}

function shortenModelLabel(model: string, maxLen = 20): string {
  const trimmed = model.trim()
  if (trimmed.length <= maxLen) return trimmed
  return `${trimmed.slice(0, maxLen - 1)}…`
}

interface RectBox {
  x1: number
  y1: number
  x2: number
  y2: number
}

function computeMicroLabels(
  bubbles: readonly ScatterBubbleItem[],
  plotLeft: number,
  plotRight: number,
  plotTop: number,
  plotBottom: number,
  reservedBoxes: readonly RectBox[] = []
): ScatterMicroLabel[] {
  const candidates = [...bubbles]
    .sort((a, b) => b.point.totalTokens - a.point.totalTokens)
    .slice(0, MAX_MICRO_LABELS)

  const placedBoxes: RectBox[] = [...reservedBoxes]
  const labels: ScatterMicroLabel[] = []
  const labelHeight = 14

  for (const bubble of candidates) {
    const text = shortenModelLabel(bubble.point.model)
    const estWidth = Math.max(36, text.length * 6.4 + 6)
    const positions: Array<{ x: number; y: number; anchor: 'start' | 'middle' | 'end' }> = [
      { x: bubble.cx, y: bubble.cy - bubble.r - 6, anchor: 'middle' },
      { x: bubble.cx, y: bubble.cy + bubble.r + 14, anchor: 'middle' },
      { x: bubble.cx + bubble.r + 6, y: bubble.cy + 4, anchor: 'start' },
      { x: bubble.cx - bubble.r - 6, y: bubble.cy + 4, anchor: 'end' },
    ]

    for (const pos of positions) {
      let x1: number
      let x2: number
      if (pos.anchor === 'middle') {
        x1 = pos.x - estWidth / 2
        x2 = pos.x + estWidth / 2
      } else if (pos.anchor === 'start') {
        x1 = pos.x
        x2 = pos.x + estWidth
      } else {
        x1 = pos.x - estWidth
        x2 = pos.x
      }
      const y1 = pos.y - labelHeight + 3
      const y2 = pos.y + 3

      if (x1 < plotLeft + 2 || x2 > plotRight - 2 || y1 < plotTop + 2 || y2 > plotBottom - 2) {
        continue
      }

      const collides = placedBoxes.some(
        (box) => !(x2 + 4 < box.x1 || x1 - 4 > box.x2 || y2 + 2 < box.y1 || y1 - 2 > box.y2)
      )
      if (!collides) {
        placedBoxes.push({ x1, y1, x2, y2 })
        labels.push({ key: bubble.key, text, x: pos.x, y: pos.y, anchor: pos.anchor })
        break
      }
    }
  }

  return labels
}

export function buildScatterPlotGeometry(params: {
  points: readonly PersonalHarnessModelPoint[]
  harnessColorMap: ReadonlyMap<string, string>
  xMetric: ScatterAxisMetric
  yMetric: ScatterAxisMetric
  sizeMetric: ScatterSizeMetric
  scaleMode: ScatterScaleMode
  width: number
  height: number
}): ScatterPlotGeometry {
  const width = Math.max(300, params.width)
  const height = Math.max(240, params.height)
  const pad = { top: 14, right: 24, bottom: 26, left: 60 }
  const plotLeft = pad.left
  const plotRight = width - pad.right
  const plotTop = pad.top
  const plotBottom = height - pad.bottom
  const plotWidth = Math.max(120, plotRight - plotLeft)
  const plotHeight = Math.max(120, plotBottom - plotTop)

  const plottedRaw: Array<{
    point: PersonalHarnessModelPoint
    xValue: number
    yValue: number
    sizeValue: number
    missingSizeSignal: boolean
  }> = []
  let omittedCount = 0

  for (const point of params.points) {
    const xVal = readScatterAxisValue(point, params.xMetric)
    const yVal = readScatterAxisValue(point, params.yMetric)
    if (xVal === null || yVal === null) {
      omittedCount += 1
      continue
    }
    const sizeVal = readScatterSizeValue(point, params.sizeMetric)
    plottedRaw.push({
      point,
      xValue: xVal,
      yValue: yVal,
      sizeValue: sizeVal,
      missingSizeSignal: params.sizeMetric !== 'fixed' && sizeVal <= 0,
    })
  }

  const xScale = buildAxisScale(
    plottedRaw.map((item) => item.xValue),
    params.xMetric,
    params.scaleMode
  )
  const yScale = buildAxisScale(
    plottedRaw.map((item) => item.yValue),
    params.yMetric,
    params.scaleMode
  )

  const maxSize = plottedRaw.reduce((max, item) => (item.sizeValue > max ? item.sizeValue : max), 0)

  const toX = (val: number) => plotLeft + xScale.project(val) * plotWidth
  const toY = (val: number) => plotBottom - yScale.project(val) * plotHeight

  // Keep ticks spaced cleanly so X labels never collide on narrow viewports
  const rawXTicks = xScale.ticks.map((value) => ({
    value,
    label: formatScatterTick(value, params.xMetric),
    pos: toX(value),
  }))
  const xTicks: ScatterTickMark[] = []
  const minXSpacing = 54
  for (const tick of rawXTicks) {
    const prev = xTicks[xTicks.length - 1]
    if (!prev || Math.abs(tick.pos - prev.pos) >= minXSpacing) {
      xTicks.push(tick)
    }
  }

  const rawYTicks = yScale.ticks.map((value) => ({
    value,
    label: formatScatterTick(value, params.yMetric),
    pos: toY(value),
  }))
  const yTicks: ScatterTickMark[] = []
  const minYSpacing = 26
  for (const tick of rawYTicks) {
    const prev = yTicks[yTicks.length - 1]
    if (!prev || Math.abs(tick.pos - prev.pos) >= minYSpacing) {
      yTicks.push(tick)
    }
  }

  // Sort largest bubbles first so smaller bubbles render on top and remain clickable
  const bubbles: ScatterBubbleItem[] = plottedRaw
    .map((item) => {
      let r: number
      if (params.sizeMetric === 'fixed') {
        r = FIXED_BUBBLE_RADIUS
      } else if (maxSize <= 0 || item.sizeValue <= 0) {
        r = MIN_BUBBLE_RADIUS
      } else {
        r = MIN_BUBBLE_RADIUS + Math.sqrt(item.sizeValue / maxSize) * (MAX_BUBBLE_RADIUS - MIN_BUBBLE_RADIUS)
      }
      return {
        key: item.point.key,
        point: item.point,
        harnessColor: params.harnessColorMap.get(item.point.harness) ?? SERIES_COLORS[0],
        xValue: item.xValue,
        yValue: item.yValue,
        sizeValue: item.sizeValue,
        missingSizeSignal: item.missingSizeSignal,
        cx: toX(item.xValue),
        cy: toY(item.yValue),
        r: Number(r.toFixed(2)),
      }
    })
    .sort((a, b) => {
      if (b.r !== a.r) return b.r - a.r
      return a.key.localeCompare(b.key)
    })

  // Reference line(s)
  let referenceGuide: ScatterReferenceGuide | null = null
  if (bubbles.length >= 2) {
    if (
      params.xMetric === 'totalTokens' &&
      params.yMetric === 'estimatedCostUsd' &&
      xScale.mode === 'linear' &&
      yScale.mode === 'linear'
    ) {
      const sumTokens = bubbles.reduce((acc, b) => acc + b.xValue, 0)
      const sumCost = bubbles.reduce((acc, b) => acc + b.yValue, 0)
      if (sumTokens > 0 && sumCost > 0) {
        const costPerToken = sumCost / sumTokens
        const endXVal = Math.min(xScale.max, yScale.max / costPerToken)
        const endYVal = endXVal * costPerToken
        const x1 = toX(0)
        const y1 = toY(0)
        const x2 = toX(endXVal)
        const y2 = toY(endYVal)
        const avgPerMillion = costPerToken * 1_000_000
        referenceGuide = {
          kind: 'unit_price_slope',
          slopeLine: {
            x1,
            y1,
            x2,
            y2,
            label: `均价 ${formatUsd(avgPerMillion)}/M`,
            labelX: Math.min(plotRight - 4, Math.max(plotLeft + 70, x2 - 4)),
            labelY: Math.max(plotTop + 14, y2 - 8),
          },
        }
      }
    } else {
      const avgX = bubbles.reduce((acc, b) => acc + b.xValue, 0) / bubbles.length
      const avgY = bubbles.reduce((acc, b) => acc + b.yValue, 0) / bubbles.length
      const xPos = toX(avgX)
      const yPos = toY(avgY)
      referenceGuide = {
        kind: 'mean_crosshair',
        meanXLine:
          xPos >= plotLeft && xPos <= plotRight
            ? { x: xPos, label: `X 均值 ${formatScatterTick(avgX, params.xMetric)}` }
            : undefined,
        meanYLine:
          yPos >= plotTop && yPos <= plotBottom
            ? { y: yPos, label: `Y 均值 ${formatScatterTick(avgY, params.yMetric)}` }
            : undefined,
      }
    }
  }

  const reservedBoxes: RectBox[] = []
  if (referenceGuide?.slopeLine) {
    const sl = referenceGuide.slopeLine
    const estWidth = sl.label.length * 7 + 8
    reservedBoxes.push({
      x1: sl.labelX - estWidth,
      y1: sl.labelY - 14,
      x2: sl.labelX + 4,
      y2: sl.labelY + 4,
    })
  }

  const labels = computeMicroLabels(
    bubbles,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    reservedBoxes
  )

  return {
    width,
    height,
    pad,
    plotLeft,
    plotRight,
    plotTop,
    plotBottom,
    plotWidth,
    plotHeight,
    xTicks,
    yTicks,
    bubbles,
    labels,
    referenceGuide,
    omittedCount,
    effectiveXScale: xScale.mode,
    effectiveYScale: yScale.mode,
  }
}

export function buildScatterTooltipRows(
  bubble: ScatterBubbleItem,
  xMetric: ScatterAxisMetric,
  yMetric: ScatterAxisMetric,
  sizeMetric: ScatterSizeMetric
): OverviewChartTooltipRow[] {
  const { point, harnessColor } = bubble
  const rows: OverviewChartTooltipRow[] = []
  const seen = new Set<string>()

  const pushMetric = (metric: ScatterAxisMetric, suffix: string) => {
    if (seen.has(metric)) return
    seen.add(metric)
    const meta = SCATTER_AXIS_META[metric]
    const raw = readScatterAxisValue(point, metric)
    const value =
      metric === 'estimatedCostUsd'
        ? `${formatExactUsd(point.estimatedCostUsd)} USD`
        : metric === 'totalTokens'
          ? `${formatCompactTokens(point.totalTokens)} (${formatPercent(point.tokenShare)})`
          : formatScatterValue(raw, metric)

    rows.push({
      label: `${meta.label} (${suffix})`,
      value,
      color: harnessColor,
      muted: raw === null,
    })
  }

  pushMetric(xMetric, 'X')
  pushMetric(yMetric, 'Y')
  if (sizeMetric !== 'fixed' && !seen.has(sizeMetric)) {
    pushMetric(sizeMetric, '气泡')
  }

  return rows
}
