import type {
  OverviewRankingItem,
  OverviewRankingSortBy,
  OverviewRankingsTotals,
} from '@toktaken/shared'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

export const OVERVIEW_RANKING_MAX_ITEMS = 8

export const OVERVIEW_RANKING_SORT_OPTIONS: ReadonlyArray<{
  value: OverviewRankingSortBy
  label: string
}> = [
  { value: 'tokens', label: 'Token' },
  { value: 'cost', label: '金额' },
]

export interface OverviewRankingBarRow {
  key: string
  label: string
  value: number
  formattedValue: string
  share: number
  formattedShare: string
  detailTitle: string
}

function readMetricValue(item: OverviewRankingItem, sortBy: OverviewRankingSortBy): number {
  return sortBy === 'cost'
    ? Math.max(0, item.estimatedCostUsd)
    : Math.max(0, item.totalTokens)
}

export function buildOverviewRankingRows(
  items: readonly OverviewRankingItem[],
  totals: OverviewRankingsTotals | undefined,
  sortBy: OverviewRankingSortBy,
  maxItems = OVERVIEW_RANKING_MAX_ITEMS
): OverviewRankingBarRow[] {
  if (items.length === 0) return []

  const sorted = [...items].sort((a, b) => {
    const primaryDiff = readMetricValue(b, sortBy) - readMetricValue(a, sortBy)
    if (primaryDiff !== 0) return primaryDiff
    const secondary: OverviewRankingSortBy = sortBy === 'cost' ? 'tokens' : 'cost'
    const secondaryDiff = readMetricValue(b, secondary) - readMetricValue(a, secondary)
    if (secondaryDiff !== 0) return secondaryDiff
    return a.label.localeCompare(b.label)
  })

  const sumOfItems = sorted.reduce((acc, item) => acc + readMetricValue(item, sortBy), 0)
  const declaredTotal =
    sortBy === 'cost' ? (totals?.estimatedCostUsd ?? 0) : (totals?.totalTokens ?? 0)
  const denominator = Math.max(declaredTotal, sumOfItems)

  return sorted.slice(0, maxItems).map((item) => {
    const value = readMetricValue(item, sortBy)
    const share = denominator > 0 && value > 0 ? Math.min(1, value / denominator) : 0
    return {
      key: item.key,
      label: item.label,
      value,
      formattedValue:
        sortBy === 'cost' ? formatUsd(item.estimatedCostUsd) : formatCompactTokens(item.totalTokens),
      share,
      formattedShare: formatPercent(share),
      detailTitle: `${formatExactNumber(item.totalTokens)} Token · ${formatExactUsd(item.estimatedCostUsd)} USD · ${formatExactNumber(item.requestCount)} 次请求`,
    }
  })
}
