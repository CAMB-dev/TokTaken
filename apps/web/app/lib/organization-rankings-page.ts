import type {
  OrganizationLeaderboardRange,
  OrganizationLeaderboardSortBy,
  OrganizationRole,
} from '@toktaken/shared'
import {
  ORGANIZATION_LEADERBOARD_RANGES,
  ORGANIZATION_LEADERBOARD_SORT_BY,
} from '@toktaken/shared'
import {
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
  formatUsd,
} from '~/lib/telemetry-format'

export const ORGANIZATION_LEADERBOARD_TABS = ['members', 'models', 'harnesses'] as const
export type OrganizationLeaderboardTab = (typeof ORGANIZATION_LEADERBOARD_TABS)[number]

export interface OrganizationLeaderboardMetricReadable {
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
  reasoningTokens: number
  cacheHitRate: number
}

export const ORGANIZATION_LEADERBOARD_RANGE_OPTIONS: ReadonlyArray<{
  value: OrganizationLeaderboardRange
  label: string
}> = [
  { value: 'today', label: '今天' },
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]

export const ORGANIZATION_LEADERBOARD_SORT_OPTIONS: ReadonlyArray<{
  value: OrganizationLeaderboardSortBy
  label: string
  icon: string
}> = [
  { value: 'tokens', label: '总 Token', icon: 'toll' },
  { value: 'cost', label: '预估金额', icon: 'payments' },
  { value: 'turns', label: '对话轮次', icon: 'forum' },
  { value: 'reasoningTokens', label: '思考 Token', icon: 'psychology' },
  { value: 'cacheHitRate', label: '缓存命中率', icon: 'bolt' },
]

const VALID_RANGES = new Set<string>(ORGANIZATION_LEADERBOARD_RANGES)
const VALID_SORTS = new Set<string>(ORGANIZATION_LEADERBOARD_SORT_BY)
const VALID_TABS = new Set<string>(ORGANIZATION_LEADERBOARD_TABS)

export function parseOrganizationLeaderboardRange(raw: unknown): OrganizationLeaderboardRange {
  return typeof raw === 'string' && VALID_RANGES.has(raw)
    ? (raw as OrganizationLeaderboardRange)
    : 'last_7d'
}

export function parseOrganizationLeaderboardSortBy(raw: unknown): OrganizationLeaderboardSortBy {
  return typeof raw === 'string' && VALID_SORTS.has(raw)
    ? (raw as OrganizationLeaderboardSortBy)
    : 'tokens'
}

export function parseOrganizationLeaderboardTab(raw: unknown): OrganizationLeaderboardTab {
  return typeof raw === 'string' && VALID_TABS.has(raw)
    ? (raw as OrganizationLeaderboardTab)
    : 'members'
}

export function readOrgLeaderboardMetricValue(
  entry: OrganizationLeaderboardMetricReadable,
  sortBy: OrganizationLeaderboardSortBy
): number {
  switch (sortBy) {
    case 'cost':
      return entry.estimatedCostUsd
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

export function formatOrgLeaderboardMetricValue(
  entry: OrganizationLeaderboardMetricReadable,
  sortBy: OrganizationLeaderboardSortBy
): string {
  switch (sortBy) {
    case 'cost':
      return formatUsd(entry.estimatedCostUsd)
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

export function orgLeaderboardSortLabel(sortBy: OrganizationLeaderboardSortBy): string {
  return (
    ORGANIZATION_LEADERBOARD_SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? '总 Token'
  )
}

export function formatOrgRoleBadge(role: OrganizationRole): string | null {
  if (role === 'owner') return '所有者'
  if (role === 'admin') return '管理员'
  return null
}
