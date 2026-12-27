import type {
  OverviewRankingSortBy,
  OverviewTrendRange,
  PersonalHarnessModelPoint,
  PersonalModelEfficiencyItem,
  PersonalReasoningEffortItem,
} from '@toktaken/shared'
import { OVERVIEW_TREND_RANGES } from '@toktaken/shared'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatReasoningEffortLabel,
  formatTokensPerSec,
  formatUsd,
} from '~/lib/telemetry-format'

export type ModelCompareMetric = 'tokens' | 'cost' | 'speed' | 'turnDuration' | 'cacheHitRate'

export type HarnessModelTableSortKey =
  | 'tokens'
  | 'cost'
  | 'cacheHitRate'
  | 'speed'
  | 'turnDuration'
  | 'turns'

export type SortDirection = 'desc' | 'asc'

export const MODEL_COMPARE_METRIC_OPTIONS: ReadonlyArray<{
  value: ModelCompareMetric
  label: string
}> = [
  { value: 'tokens', label: 'Token' },
  { value: 'cost', label: '预估额度' },
  { value: 'speed', label: '模型速度' },
  { value: 'turnDuration', label: '轮均耗时' },
  { value: 'cacheHitRate', label: '缓存命中率' },
]

export const MODEL_COMPARE_MAX_ITEMS = 8

const VALID_RANGES: ReadonlySet<string> = new Set(OVERVIEW_TREND_RANGES)

export function parseOverviewTrendRange(raw: unknown, fallback: OverviewTrendRange = 'last_7d'): OverviewTrendRange {
  return typeof raw === 'string' && VALID_RANGES.has(raw) ? (raw as OverviewTrendRange) : fallback
}

export interface ModelCompareBarRow {
  key: string
  label: string
  primaryReasoningEffort: string | null
  value: number | null
  formattedValue: string
  secondaryText: string
  ratio: number
  detailTitle: string
}

function readCompareMetricValue(
  item: PersonalModelEfficiencyItem,
  metric: ModelCompareMetric
): number | null {
  switch (metric) {
    case 'tokens':
      return item.totalTokens
    case 'cost':
      return item.estimatedCostUsd
    case 'speed':
      return item.outputTokensPerSec
    case 'turnDuration':
      return item.avgTurnDurationMs
    case 'cacheHitRate':
      return item.inputTokens + item.cacheReadTokens > 0 ? item.cacheHitRate : null
  }
}

export function buildModelCompareRows(
  models: readonly PersonalModelEfficiencyItem[],
  metric: ModelCompareMetric,
  maxItems = MODEL_COMPARE_MAX_ITEMS
): ModelCompareBarRow[] {
  if (models.length === 0) return []

  const sorted = [...models].sort((a, b) => {
    const av = readCompareMetricValue(a, metric)
    const bv = readCompareMetricValue(b, metric)
    if (av === null && bv === null) return b.totalTokens - a.totalTokens
    if (av === null) return 1
    if (bv === null) return -1
    if (bv !== av) return bv - av
    return b.totalTokens - a.totalTokens
  })

  const top = sorted.slice(0, maxItems)
  const maxVal = top.reduce((max, item) => {
    const val = readCompareMetricValue(item, metric)
    return val !== null && val > max ? val : max
  }, 0)

  return top.map((item) => {
    const value = readCompareMetricValue(item, metric)
    let formattedValue: string
    let secondaryText: string
    let ratio: number

    if (metric === 'tokens') {
      formattedValue = formatCompactTokens(item.totalTokens)
      secondaryText = formatPercent(item.tokenShare)
      ratio = item.tokenShare
    } else if (metric === 'cost') {
      formattedValue = formatUsd(item.estimatedCostUsd)
      secondaryText = formatPercent(item.costShare)
      ratio = item.costShare
    } else if (metric === 'speed') {
      formattedValue = formatTokensPerSec(item.outputTokensPerSec)
      secondaryText =
        item.avgLatencyMs !== null ? `请求均耗 ${formatDurationMs(item.avgLatencyMs)}` : '无有效耗时'
      ratio = value !== null && maxVal > 0 ? Math.min(1, value / maxVal) : 0
    } else if (metric === 'turnDuration') {
      formattedValue = formatDurationMs(item.avgTurnDurationMs)
      secondaryText = `${formatCompactTokens(item.turnCount)} 轮`
      ratio = value !== null && maxVal > 0 ? Math.min(1, value / maxVal) : 0
    } else {
      formattedValue = value !== null ? formatPercent(value) : '—'
      secondaryText =
        item.cacheReadTokens > 0
          ? `命中 ${formatCompactTokens(item.cacheReadTokens)}`
          : '无缓存读取'
      ratio = value !== null ? Math.min(1, Math.max(0, value)) : 0
    }

    const detailParts = [
      `${formatExactNumber(item.totalTokens)} Token`,
      `${formatExactUsd(item.estimatedCostUsd)} USD`,
      `缓存命中 ${formatPercent(item.cacheHitRate)}`,
      `速度 ${formatTokensPerSec(item.outputTokensPerSec)}`,
      `轮均 ${formatDurationMs(item.avgTurnDurationMs)}`,
    ]

    return {
      key: item.key,
      label: item.label,
      primaryReasoningEffort: item.primaryReasoningEffort,
      value,
      formattedValue,
      secondaryText,
      ratio,
      detailTitle: detailParts.join(' · '),
    }
  })
}

export function sortReasoningEffortsByMetric(
  efforts: readonly PersonalReasoningEffortItem[],
  sortBy: OverviewRankingSortBy
): PersonalReasoningEffortItem[] {
  return [...efforts].sort((a, b) => {
    const primary =
      sortBy === 'cost'
        ? b.estimatedCostUsd - a.estimatedCostUsd
        : b.totalTokens - a.totalTokens
    if (primary !== 0) return primary
    const secondary =
      sortBy === 'cost'
        ? b.totalTokens - a.totalTokens
        : b.estimatedCostUsd - a.estimatedCostUsd
    if (secondary !== 0) return secondary
    return a.key.localeCompare(b.key)
  })
}

export function sortHarnessModelsForTable(
  points: readonly PersonalHarnessModelPoint[],
  sortKey: HarnessModelTableSortKey,
  direction: SortDirection
): PersonalHarnessModelPoint[] {
  const dir = direction === 'asc' ? 1 : -1
  return [...points].sort((a, b) => {
    const read = (item: PersonalHarnessModelPoint): number | null => {
      switch (sortKey) {
        case 'tokens':
          return item.totalTokens
        case 'cost':
          return item.estimatedCostUsd
        case 'cacheHitRate':
          return item.inputTokens + item.cacheReadTokens > 0 ? item.cacheHitRate : null
        case 'speed':
          return item.outputTokensPerSec
        case 'turnDuration':
          return item.avgTurnDurationMs
        case 'turns':
          return item.turnCount
      }
    }

    const av = read(a)
    const bv = read(b)
    if (av === null && bv === null) return b.totalTokens - a.totalTokens
    if (av === null) return 1
    if (bv === null) return -1
    if (av !== bv) return (av - bv) * dir
    return b.totalTokens - a.totalTokens
  })
}

const EFFORT_BAR_CLASS_MAP: Record<string, string> = {
  max: 'bg-chart-5',
  xhigh: 'bg-chart-5',
  high: 'bg-chart-1',
  medium: 'bg-chart-3',
  low: 'bg-chart-4',
  minimal: 'bg-chart-2',
  none: 'bg-(--md-sys-color-outline-variant)',
}

export function reasoningEffortBarClass(key: string): string {
  return EFFORT_BAR_CLASS_MAP[key.trim().toLowerCase()] ?? 'bg-chart-1'
}

export function reasoningEffortTagClass(key: string): string {
  const normalized = key.trim().toLowerCase()
  if (normalized === 'high' || normalized === 'xhigh' || normalized === 'max') {
    return 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
  }
  if (normalized === 'medium') {
    return 'bg-(--md-sys-color-primary-container)/70 text-(--md-sys-color-on-primary-container)'
  }
  return 'bg-(--md-sys-color-surface-container-high) text-muted-foreground'
}

export function formatReasoningEffortChip(key: string | null | undefined): string {
  if (!key) return '—'
  return formatReasoningEffortLabel(key)
}
