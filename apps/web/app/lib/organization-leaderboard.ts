import type {
  OverviewRankingItem,
  OverviewRankingSortBy,
  OverviewRankingsTotals,
} from '@toktaken/shared'
import { formatPercent } from '~/lib/telemetry-format'

const USD_RANKING_PRECISION = 10_000

export interface OrganizationLeaderboardRow {
  key: string
  userId: number
  rank: number
  displayName: string
  avatarUrl: string | null
  initials: string
  isCurrentUser: boolean
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  share: number
  formattedShare: string
}

function readMetricValue(item: OverviewRankingItem, sortBy: OverviewRankingSortBy): number {
  return sortBy === 'cost'
    ? Math.max(0, item.estimatedCostUsd)
    : Math.max(0, item.totalTokens)
}

function readRankUnits(item: OverviewRankingItem, sortBy: OverviewRankingSortBy): number {
  return sortBy === 'cost'
    ? Math.round(Math.max(0, item.estimatedCostUsd) * USD_RANKING_PRECISION)
    : Math.max(0, item.totalTokens)
}

function deriveFallbackInitials(displayName: string): string {
  const trimmed = displayName.trim()
  if (!trimmed) return 'TT'
  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase()
  }
  return trimmed.slice(0, 2).toUpperCase()
}

export function buildOrganizationLeaderboardRows(
  items: readonly OverviewRankingItem[],
  totals: OverviewRankingsTotals | undefined,
  sortBy: OverviewRankingSortBy,
  currentUserId?: number | null
): OrganizationLeaderboardRow[] {
  if (items.length === 0) return []

  const sorted = [...items].sort((a, b) => {
    const primaryDiff = readRankUnits(b, sortBy) - readRankUnits(a, sortBy)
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

  let previousUnits: number | null = null
  let currentRank = 0

  return sorted.map((item, index) => {
    const units = readRankUnits(item, sortBy)
    if (previousUnits === null || units !== previousUnits) {
      currentRank = index + 1
      previousUnits = units
    }

    const value = readMetricValue(item, sortBy)
    const share = denominator > 0 && value > 0 ? Math.min(1, value / denominator) : 0
    const parsedUserId = Number(item.key)
    const userId = Number.isFinite(parsedUserId) ? parsedUserId : 0
    const isCurrentUser =
      currentUserId != null && item.key.trim() !== '' && parsedUserId === currentUserId

    return {
      key: item.key,
      userId,
      rank: currentRank,
      displayName: item.label,
      avatarUrl: item.avatarUrl ?? null,
      initials: item.initials?.trim() || deriveFallbackInitials(item.label),
      isCurrentUser,
      totalTokens: Math.max(0, item.totalTokens),
      estimatedCostUsd: Math.max(0, item.estimatedCostUsd),
      turnCount: Math.max(0, item.turnCount),
      requestCount: Math.max(0, item.requestCount),
      share,
      formattedShare: formatPercent(share),
    }
  })
}
