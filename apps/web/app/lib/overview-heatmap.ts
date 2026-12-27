import type { OverviewChartTooltipRow } from '~/lib/overview-charts'
import { formatCompactTokens, formatExactNumber, formatUsd } from '~/lib/telemetry-format'

export interface HeatmapDayInput {
  date: string
  bucketStart: string
  totalTokens: number
  turnCount: number
  requestCount: number
  estimatedCostUsd?: number
}

export type HeatmapIntensityLevel = 0 | 1 | 2 | 3 | 4

export const HEATMAP_LEGEND_LEVELS: readonly HeatmapIntensityLevel[] = [0, 1, 2, 3, 4]

export const HEATMAP_WEEKDAY_LABELS: ReadonlyArray<string> = ['', '一', '', '三', '', '五', '']

const WEEKDAY_NAMES_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const

export interface OverviewHeatmapCell {
  index: number
  col: number
  row: number
  date: string
  weekdayName: string
  totalTokens: number
  estimatedCostUsd?: number
  turnCount: number
  requestCount: number
  level: HeatmapIntensityLevel
  isToday: boolean
  ariaLabel: string
}

export interface OverviewHeatmapMonthLabel {
  key: string
  col: number
  label: string
}

export interface OverviewHeatmapMatrix {
  columnCount: number
  /** Row-major 7 × columnCount matrix (`rows[weekday][col]`) for direct CSS Grid rendering */
  rows: ReadonlyArray<ReadonlyArray<OverviewHeatmapCell | null>>
  monthLabels: OverviewHeatmapMonthLabel[]
  cellsByIndex: OverviewHeatmapCell[]
}

function parseLocalDateParts(dateStr: string): {
  year: number
  month: number
  day: number
  weekday: number
} {
  const [yRaw, mRaw, dRaw] = dateStr.split('-')
  const year = Number(yRaw) || 1970
  const month = Number(mRaw) || 1
  const day = Number(dRaw) || 1
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return { year, month, day, weekday }
}

function readQuantile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0
  const position = (sorted.length - 1) * p
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const lowerVal = sorted[lower] ?? 0
  const upperVal = sorted[upper] ?? lowerVal
  return lowerVal + (upperVal - lowerVal) * (position - lower)
}

function resolveThresholds(days: readonly HeatmapDayInput[]): {
  q1: number
  q2: number
  q3: number
  max: number
  useRatioFallback: boolean
} {
  const positives = days
    .map((day) => Math.max(0, day.totalTokens))
    .filter((tokens) => tokens > 0)
    .sort((a, b) => a - b)

  if (positives.length === 0) {
    return { q1: 0, q2: 0, q3: 0, max: 0, useRatioFallback: true }
  }

  const min = positives[0] ?? 0
  const max = positives[positives.length - 1] ?? 0
  if (positives.length < 4 || min === max) {
    return { q1: 0, q2: 0, q3: 0, max, useRatioFallback: true }
  }

  return {
    q1: readQuantile(positives, 0.25),
    q2: readQuantile(positives, 0.5),
    q3: readQuantile(positives, 0.75),
    max,
    useRatioFallback: false,
  }
}

function resolveCellLevel(
  tokens: number,
  thresholds: ReturnType<typeof resolveThresholds>
): HeatmapIntensityLevel {
  if (!Number.isFinite(tokens) || tokens <= 0) return 0
  if (thresholds.useRatioFallback) {
    if (thresholds.max <= 0) return 1
    const ratio = tokens / thresholds.max
    if (ratio <= 0.25) return 1
    if (ratio <= 0.5) return 2
    if (ratio <= 0.75) return 3
    return 4
  }
  if (tokens <= thresholds.q1) return 1
  if (tokens <= thresholds.q2) return 2
  if (tokens <= thresholds.q3) return 3
  return 4
}

/**
 * Converts a chronological daily activity array (trailing 365 local calendar days)
 * into a Sunday-first 7-row × N-column matrix with non-overlapping month headers.
 */
export function buildHeatmapMatrix(
  days: readonly HeatmapDayInput[],
  options?: { showCost?: boolean }
): OverviewHeatmapMatrix {
  const showCost = options?.showCost ?? true
  if (days.length === 0) {
    return {
      columnCount: 0,
      rows: Array.from({ length: 7 }, () => []),
      monthLabels: [],
      cellsByIndex: [],
    }
  }

  const firstParts = parseLocalDateParts(days[0]!.date)
  const leadingPad = firstParts.weekday
  const columnCount = Math.ceil((leadingPad + days.length) / 7)
  const thresholds = resolveThresholds(days)

  const rows: Array<Array<OverviewHeatmapCell | null>> = Array.from({ length: 7 }, () =>
    Array.from({ length: columnCount }, () => null)
  )
  const cellsByIndex: OverviewHeatmapCell[] = []
  const monthCandidates: OverviewHeatmapMonthLabel[] = []

  const lastIndex = days.length - 1

  for (let index = 0; index < days.length; index++) {
    const day = days[index]!
    const parts = parseLocalDateParts(day.date)
    const slot = leadingPad + index
    const col = Math.floor(slot / 7)
    const row = slot % 7
    const level = resolveCellLevel(day.totalTokens, thresholds)
    const weekdayName = WEEKDAY_NAMES_ZH[parts.weekday] ?? ''
    const isToday = index === lastIndex

    const costText =
      showCost && typeof day.estimatedCostUsd === 'number'
        ? `，预估价值 ${formatUsd(day.estimatedCostUsd)}`
        : ''
    const ariaLabel =
      day.totalTokens > 0
        ? `${day.date} ${weekdayName}，总 Token ${formatCompactTokens(day.totalTokens)}${costText}`
        : `${day.date} ${weekdayName}，当日无用量`

    const cell: OverviewHeatmapCell = {
      index,
      col,
      row,
      date: day.date,
      weekdayName,
      totalTokens: day.totalTokens,
      estimatedCostUsd: day.estimatedCostUsd,
      turnCount: day.turnCount,
      requestCount: day.requestCount,
      level,
      isToday,
      ariaLabel,
    }

    rows[row]![col] = cell
    cellsByIndex.push(cell)

    if (index === 0 || parts.day === 1) {
      monthCandidates.push({
        key: `${parts.year}-${parts.month}-${col}`,
        col,
        label: `${parts.month}月`,
      })
    }
  }

  // Drop a partial opening-month label if the next month starts within 2 columns, avoiding overlap.
  const monthLabels: OverviewHeatmapMonthLabel[] = []
  for (let idx = 0; idx < monthCandidates.length; idx++) {
    const candidate = monthCandidates[idx]!
    const next = monthCandidates[idx + 1]
    if (idx === 0 && next && next.col - candidate.col < 3) {
      continue
    }
    const prev = monthLabels[monthLabels.length - 1]
    if (prev && candidate.col - prev.col < 3) {
      continue
    }
    if (columnCount - candidate.col < 2 && monthLabels.length > 0) {
      continue
    }
    monthLabels.push(candidate)
  }

  return {
    columnCount,
    rows,
    monthLabels,
    cellsByIndex,
  }
}

export function getHeatmapLevelColorVar(level: HeatmapIntensityLevel): string {
  return `var(--ds-heatmap-${level})`
}

export function resolveHeatmapNextDayIndex(
  currentIndex: number,
  key: string,
  lastIndex: number
): number | null {
  if (lastIndex < 0) return null
  if (key === 'ArrowLeft') return Math.max(0, currentIndex - 7)
  if (key === 'ArrowRight') return Math.min(lastIndex, currentIndex + 7)
  if (key === 'ArrowUp') return Math.max(0, currentIndex - 1)
  if (key === 'ArrowDown') return Math.min(lastIndex, currentIndex + 1)
  return null
}

export function buildHeatmapTooltipRows(
  cell: OverviewHeatmapCell,
  options?: { showCost?: boolean }
): OverviewChartTooltipRow[] {
  const showCost = options?.showCost ?? true
  if (cell.totalTokens <= 0) {
    return [
      {
        label: '当日无用量',
        value: '0',
        color: getHeatmapLevelColorVar(0),
        muted: true,
      },
    ]
  }

  const rows: OverviewChartTooltipRow[] = [
    {
      label: '总 Token',
      value: formatCompactTokens(cell.totalTokens),
      color: getHeatmapLevelColorVar(cell.level),
    },
  ]

  if (showCost && typeof cell.estimatedCostUsd === 'number') {
    rows.push({
      label: '预估价值',
      value: formatUsd(cell.estimatedCostUsd),
    })
  }

  rows.push({
    label: '轮次与请求',
    value: `${formatExactNumber(cell.turnCount)} 轮 · ${formatExactNumber(cell.requestCount)} 次`,
    muted: true,
  })

  return rows
}
