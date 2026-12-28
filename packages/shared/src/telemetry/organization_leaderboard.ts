import type { OrganizationRole } from '../scope/scope.js'
import type { TelemetryTimeRange } from './query.js'

/**
 * Time ranges available on the internal organization leaderboard (`/org/:slug/rankings`).
 */
export const ORGANIZATION_LEADERBOARD_RANGES = [
  'today',
  'last_7d',
  'last_30d',
  'this_year',
] as const
export type OrganizationLeaderboardRange = (typeof ORGANIZATION_LEADERBOARD_RANGES)[number]

/**
 * Ranking dimensions supported by the internal organization leaderboard.
 * Unlike the public leaderboard, internal org views may rank by model-attributed estimated USD cost.
 */
export const ORGANIZATION_LEADERBOARD_SORT_BY = [
  'tokens',
  'cost',
  'turns',
  'reasoningTokens',
  'cacheHitRate',
] as const
export type OrganizationLeaderboardSortBy = (typeof ORGANIZATION_LEADERBOARD_SORT_BY)[number]

export interface OrganizationLeaderboardQueryParams {
  range?: OrganizationLeaderboardRange
  sortBy?: OrganizationLeaderboardSortBy
  /**
   * Viewer's local UTC offset in minutes (`-new Date().getTimezoneOffset()`),
   * e.g. `+480` for UTC+8. Defaults to `0` (UTC).
   */
  tzOffsetMinutes?: number
  limit?: number
}

export interface OrganizationLeaderboardMemberEntry {
  /** 1-based standard competition rank (`1, 2, 2, 4`) */
  rank: number
  userId: number
  displayName: string
  initials: string
  avatarUrl: string | null
  role: OrganizationRole
  totalTokens: number
  outputTokens: number
  reasoningTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  /** Share of total tokens across all active members in the selected window */
  tokenShare: number
  /** Share of estimated cost across all active members in the selected window */
  costShare: number
  topModel: string | null
  topHarness: string | null
}

export interface OrganizationLeaderboardSummary {
  /** Total members currently belonging to the organization */
  memberCount: number
  /** Organization members with positive token usage in the selected window */
  activeMemberCount: number
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  reasoningTokens: number
  /** Weighted cache hit rate across all active organization members */
  avgCacheHitRate: number
}

export interface OrganizationLeaderboardDimensionEntry {
  /** 1-based standard competition rank (`1, 2, 2, 4`) */
  rank: number
  key: string
  label: string
  totalTokens: number
  outputTokens: number
  reasoningTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  /** Share of total tokens across active organization usage in this dimension */
  tokenShare: number
  /** Share of estimated cost across active organization usage in this dimension */
  costShare: number
  /** Distinct organization members who used this model or harness */
  memberCount: number
  /** Top paired harness for a model, or top paired model for a harness */
  topCompanion: string | null
}

/**
 * Response payload for `GET /api/v1/analytics/leaderboard/organizations/:id`.
 * Internal to organization members only; never exposed publicly or shareable.
 */
export interface OrganizationLeaderboardResponse {
  organization: {
    id: number
    slug: string
    name: string
    avatarUrl: string | null
    role: OrganizationRole
    memberCount: number
  }
  range: OrganizationLeaderboardRange
  sortBy: OrganizationLeaderboardSortBy
  generatedAt: string
  tzOffsetMinutes: number
  timeRange: TelemetryTimeRange
  summary: OrganizationLeaderboardSummary
  viewerEntry: OrganizationLeaderboardMemberEntry | null
  members: OrganizationLeaderboardMemberEntry[]
  modelRankings: OrganizationLeaderboardDimensionEntry[]
  harnessRankings: OrganizationLeaderboardDimensionEntry[]
}
