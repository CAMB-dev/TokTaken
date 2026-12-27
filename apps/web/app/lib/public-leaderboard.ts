import type {
  PublicLeaderboardRange,
  PublicLeaderboardSortBy,
} from '@toktaken/shared'
import { PUBLIC_LEADERBOARD_RANGES, PUBLIC_LEADERBOARD_SORT_BY } from '@toktaken/shared'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

export const CONSOLE_LEADERBOARD_TABS = ['users', 'models', 'harnesses'] as const
export type ConsoleLeaderboardTab = (typeof CONSOLE_LEADERBOARD_TABS)[number]

export interface LeaderboardMetricReadable {
  totalTokens: number
  turnCount: number
  reasoningTokens: number
  cacheHitRate: number
}

export const PUBLIC_LEADERBOARD_RANGE_OPTIONS: ReadonlyArray<{
  value: PublicLeaderboardRange
  label: string
}> = [
  { value: 'today', label: '今天' },
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]

export const PUBLIC_LEADERBOARD_SORT_OPTIONS: ReadonlyArray<{
  value: PublicLeaderboardSortBy
  label: string
  icon: string
}> = [
  { value: 'tokens', label: '总 Token', icon: 'toll' },
  { value: 'turns', label: '对话轮次', icon: 'forum' },
  { value: 'reasoningTokens', label: '思考 Token', icon: 'psychology' },
  { value: 'cacheHitRate', label: '缓存命中率', icon: 'bolt' },
]

const VALID_RANGES = new Set<string>(PUBLIC_LEADERBOARD_RANGES)
const VALID_SORTS = new Set<string>(PUBLIC_LEADERBOARD_SORT_BY)
const VALID_CONSOLE_TABS = new Set<string>(CONSOLE_LEADERBOARD_TABS)

export function parsePublicLeaderboardRange(raw: unknown): PublicLeaderboardRange {
  return typeof raw === 'string' && VALID_RANGES.has(raw)
    ? (raw as PublicLeaderboardRange)
    : 'last_7d'
}

export function parsePublicLeaderboardSortBy(raw: unknown): PublicLeaderboardSortBy {
  return typeof raw === 'string' && VALID_SORTS.has(raw)
    ? (raw as PublicLeaderboardSortBy)
    : 'tokens'
}

export function parseConsoleLeaderboardTab(raw: unknown): ConsoleLeaderboardTab {
  return typeof raw === 'string' && VALID_CONSOLE_TABS.has(raw)
    ? (raw as ConsoleLeaderboardTab)
    : 'users'
}

export function readLeaderboardMetricValue(
  entry: LeaderboardMetricReadable,
  sortBy: PublicLeaderboardSortBy
): number {
  switch (sortBy) {
    case 'turns':
      return entry.turnCount
    case 'reasoningTokens':
      return entry.reasoningTokens
    case 'cacheHitRate':
      return entry.cacheHitRate
    case 'tokens':
    default:
      return entry.totalTokens
  }
}

export function formatLeaderboardMetricValue(
  entry: LeaderboardMetricReadable,
  sortBy: PublicLeaderboardSortBy
): string {
  switch (sortBy) {
    case 'turns':
      return `${formatExactNumber(entry.turnCount)} 轮`
    case 'reasoningTokens':
      return formatCompactTokens(entry.reasoningTokens)
    case 'cacheHitRate':
      return formatPercent(entry.cacheHitRate)
    case 'tokens':
    default:
      return formatCompactTokens(entry.totalTokens)
  }
}

export function leaderboardSortLabel(sortBy: PublicLeaderboardSortBy): string {
  return PUBLIC_LEADERBOARD_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? '总 Token'
}

export function leaderboardRankBadgeClass(rank: number): string {
  if (rank === 1) return 'bg-(--ds-tone-yellow) text-(--ds-on-tone-yellow) font-medium'
  if (rank === 2) return 'bg-(--md-sys-color-surface-container-high) text-foreground font-medium'
  if (rank === 3) return 'bg-(--ds-tone-orange) text-(--ds-on-tone-orange) font-medium'
  return 'text-muted-foreground'
}
