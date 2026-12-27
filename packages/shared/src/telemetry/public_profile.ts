import type { TelemetryTimeRange } from './query.js'

/**
 * Curated period presets exposed on a user's standalone public profile page (`/u/:slug`).
 */
export const PUBLIC_PROFILE_RANGES = ['last_7d', 'last_30d', 'this_year'] as const
export type PublicProfileRange = (typeof PUBLIC_PROFILE_RANGES)[number]

export interface PublicProfileQueryParams {
  range?: PublicProfileRange
  /**
   * Viewer's local UTC offset in minutes (`-new Date().getTimezoneOffset()`),
   * e.g. `+480` for UTC+8. Defaults to `0` (UTC).
   */
  tzOffsetMinutes?: number
}

/**
 * Privacy-safe public identity metadata.
 * Deliberately excludes email, phoneNumber, OAuth provider IDs, and internal user IDs.
 */
export interface PublicProfileIdentity {
  displayName: string
  initials: string
  avatarUrl: string | null
  personalSlug: string
  memberSince: string
}

/**
 * Privacy-safe aggregated usage metrics for the selected public profile period.
 * Deliberately excludes USD cost estimates, device counts, project names, and error logs.
 */
export interface PublicProfileSummary {
  totalTokens: number
  inputTokens: number
  outputTokens: number
  normalOutputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  cacheHitRate: number
  reasoningShare: number
  turnCount: number
  requestCount: number
  totalTurnDurationMs: number
  avgTurnDurationMs: number | null
  activeModelCount: number
  activeHarnessCount: number
}

export interface PublicProfileTrendPoint {
  bucketStart: string
  label: string
  totalTokens: number
  turnCount: number
  requestCount: number
}

export interface PublicProfileHeatmapDay {
  /** Local calendar date (`YYYY-MM-DD`) */
  date: string
  /** UTC ISO start timestamp of that local calendar day */
  bucketStart: string
  totalTokens: number
  turnCount: number
  requestCount: number
}

export interface PublicProfileHeatmapSummary {
  activeDays: number
  longestStreakDays: number
  currentStreakDays: number
  totalTokens: number
  maxDailyTokens: number
}

export interface PublicProfileHeatmap {
  generatedAt: string
  tzOffsetMinutes: number
  timeRange: TelemetryTimeRange
  summary: PublicProfileHeatmapSummary
  days: PublicProfileHeatmapDay[]
}

export interface PublicProfileDimensionItem {
  key: string
  label: string
  totalTokens: number
  tokenShare: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
}

export interface PublicProfileReasoningEffortItem {
  key: string
  totalTokens: number
  tokenShare: number
  reasoningShare: number
  avgTurnDurationMs: number | null
}

/**
 * Response payload for `GET /api/v1/public/profiles/:slug`.
 */
export interface PublicProfileResponse {
  range: PublicProfileRange
  bucket: '1d'
  generatedAt: string
  tzOffsetMinutes: number
  timeRange: TelemetryTimeRange
  profile: PublicProfileIdentity
  summary: PublicProfileSummary
  topModel: PublicProfileDimensionItem | null
  topHarness: PublicProfileDimensionItem | null
  heatmap: PublicProfileHeatmap
  trend: PublicProfileTrendPoint[]
  models: PublicProfileDimensionItem[]
  harnesses: PublicProfileDimensionItem[]
  reasoningEfforts: PublicProfileReasoningEffortItem[]
}
