import type { TelemetryTimeRange } from './query.js'

/**
 * Time ranges available on the standalone public developer leaderboard (`/leaderboard`).
 */
export const PUBLIC_LEADERBOARD_RANGES = ['today', 'last_7d', 'last_30d', 'this_year'] as const
export type PublicLeaderboardRange = (typeof PUBLIC_LEADERBOARD_RANGES)[number]

/**
 * Ranking dimensions supported by the public developer leaderboard.
 * Strictly privacy-safe: never ranks or exposes USD cost estimates.
 */
export const PUBLIC_LEADERBOARD_SORT_BY = [
  'tokens',
  'turns',
  'reasoningTokens',
  'cacheHitRate',
] as const
export type PublicLeaderboardSortBy = (typeof PUBLIC_LEADERBOARD_SORT_BY)[number]

export interface PublicLeaderboardQueryParams {
  range?: PublicLeaderboardRange
  sortBy?: PublicLeaderboardSortBy
  /**
   * Viewer's local UTC offset in minutes (`-new Date().getTimezoneOffset()`),
   * e.g. `+480` for UTC+8. Defaults to `0` (UTC).
   */
  tzOffsetMinutes?: number
  limit?: number
}

export interface PublicLeaderboardEntry {
  /** 1-based standard competition rank (`1, 2, 2, 4`) */
  rank: number
  personalSlug: string
  displayName: string
  initials: string
  avatarUrl: string | null
  totalTokens: number
  outputTokens: number
  reasoningTokens: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  /** Share of total tokens across all active public developers in the selected window */
  tokenShare: number
  topModel: string | null
  topHarness: string | null
}

export interface PublicLeaderboardSummary {
  /** Total accounts that have opted into a public profile */
  publicProfileCount: number
  /** Public accounts with positive token usage in the selected window */
  activeDeveloperCount: number
  totalTokens: number
  turnCount: number
  requestCount: number
  reasoningTokens: number
  /** Weighted cache hit rate across all active public developers */
  avgCacheHitRate: number
}

export type PublicLeaderboardStackedBucket = '1h' | '1d' | '1w'

export interface PublicLeaderboardDimensionEntry {
  /** 1-based standard competition rank (`1, 2, 2, 4`) */
  rank: number
  key: string
  label: string
  totalTokens: number
  outputTokens: number
  reasoningTokens: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  /** Share of total tokens across all active public usage in this dimension */
  tokenShare: number
  /** Distinct opted-in public developers who used this model or harness */
  developerCount: number
  /** Top paired harness for a model, or top paired model for a harness */
  topCompanion: string | null
}

export interface PublicLeaderboardStackedSeriesItem {
  key: string
  label: string
  isOther?: boolean
  totalTokens: number
}

export interface PublicLeaderboardStackedSegment {
  key: string
  totalTokens: number
  turnCount: number
  reasoningTokens: number
}

export interface PublicLeaderboardStackedPoint {
  /** Start of the bucket as ISO-8601 UTC string */
  bucketStart: string
  /** Local bucket key: `YYYY-MM-DD HH:00` for '1h', `YYYY-MM-DD` for '1d' or '1w' */
  label: string
  totalTokens: number
  turnCount: number
  reasoningTokens: number
  segments: PublicLeaderboardStackedSegment[]
}

export interface PublicLeaderboardStackedSeries {
  bucket: PublicLeaderboardStackedBucket
  series: PublicLeaderboardStackedSeriesItem[]
  points: PublicLeaderboardStackedPoint[]
}

/**
 * Response payload for `GET /api/v1/public/leaderboard`.
 */
export interface PublicLeaderboardResponse {
  range: PublicLeaderboardRange
  sortBy: PublicLeaderboardSortBy
  generatedAt: string
  tzOffsetMinutes: number
  timeRange: TelemetryTimeRange
  summary: PublicLeaderboardSummary
  entries: PublicLeaderboardEntry[]
  modelRankings: PublicLeaderboardDimensionEntry[]
  harnessRankings: PublicLeaderboardDimensionEntry[]
  modelTimeSeries: PublicLeaderboardStackedSeries
  harnessTimeSeries: PublicLeaderboardStackedSeries
}
