import type { OrganizationRole } from '../scope/scope.js'
import type { TelemetryTimeRange } from './query.js'

/** Number of rolling 7-day buckets returned on the annual organization trends page (`52 * 7 = 364` days). */
export const ORGANIZATION_TRENDS_WEEK_COUNT = 52
export const ORGANIZATION_TRENDS_BUCKET_DAYS = 7

export const ORGANIZATION_TRENDS_STACK_DIMENSIONS = [
  'models',
  'harnesses',
  'reasoningEfforts',
] as const
export type OrganizationTrendsStackDimension =
  (typeof ORGANIZATION_TRENDS_STACK_DIMENSIONS)[number]

export const ORGANIZATION_TRENDS_STACK_METRICS = ['tokens', 'cost', 'turns'] as const
export type OrganizationTrendsStackMetric = (typeof ORGANIZATION_TRENDS_STACK_METRICS)[number]

export interface OrganizationTrendsQueryParams {
  /** Signed minutes east of UTC (e.g. +480 for UTC+8, -300 for UTC-5). Defaults to 0 (UTC). */
  tzOffsetMinutes?: number
}

export interface OrganizationTrendsSummary {
  /** Current total members in the organization */
  memberCount: number
  /** Distinct organization members active across the entire 52-week (364-day) window */
  annualActiveMemberCount: number
  /** Distinct active members in the latest 7-day bucket (index 51) */
  latestWeekActiveMemberCount: number
  /** Peak distinct active members observed in any single 7-day bucket across the 52 weeks */
  peakWeekActiveMemberCount: number
  /** 364-day cumulative tokens */
  totalTokens: number
  /** 364-day cumulative estimated USD cost */
  estimatedCostUsd: number
  /** 364-day cumulative prompt cache savings in USD */
  cacheSavingsUsd: number
  /** 364-day cumulative logical turns */
  turnCount: number
  /** 364-day cumulative LLM requests */
  requestCount: number
  /** 364-day cumulative reasoning tokens */
  reasoningTokens: number
  /** Average USD cost per logical turn across the 364-day window (`null` when `turnCount === 0`) */
  avgCostPerTurnUsd: number | null
  /** Weighted 364-day prompt cache hit rate (`cacheRead / (input + cacheRead)`, `0..1`) */
  avgCacheHitRate: number
  /** Weighted 364-day reasoning share (`reasoning / output`, `0..1`) */
  avgReasoningShare: number
  /** Distinct models observed across the 52-week window */
  activeModelCount: number
  /** Distinct harnesses observed across the 52-week window */
  activeHarnessCount: number
  /** Distinct reasoning efforts observed across the 52-week window */
  activeReasoningEffortCount: number
}

export interface OrganizationTrendsStackedSeriesItem {
  key: string
  label: string
  isOther?: boolean
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
}

export interface OrganizationTrendsStackedSegment {
  key: string
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
}

export interface OrganizationTrendsStackedPoint {
  /** Inclusive start of the 7-day bucket as ISO-8601 UTC string */
  bucketStart: string
  /** Exclusive end of the 7-day bucket as ISO-8601 UTC string */
  bucketEnd: string
  /** Local start calendar date `YYYY-MM-DD` */
  startDate: string
  /** Local inclusive end calendar date `YYYY-MM-DD` (startDate + 6 days) */
  endDate: string
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
  segments: OrganizationTrendsStackedSegment[]
}

export interface OrganizationTrendsStackedSeries {
  /** Total distinct items observed before folding tail beyond top N into `__other__` */
  totalItemCount: number
  series: OrganizationTrendsStackedSeriesItem[]
  points: OrganizationTrendsStackedPoint[]
}

export interface OrganizationTrendsWeeklyPoint {
  /** Inclusive start of the 7-day bucket as ISO-8601 UTC string */
  bucketStart: string
  /** Exclusive end of the 7-day bucket as ISO-8601 UTC string */
  bucketEnd: string
  /** Local start calendar date `YYYY-MM-DD` */
  startDate: string
  /** Local inclusive end calendar date `YYYY-MM-DD` (startDate + 6 days) */
  endDate: string
  totalTokens: number
  inputTokens: number
  normalOutputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  estimatedCostUsd: number
  cacheSavingsUsd: number
  turnCount: number
  requestCount: number
  /** Average USD cost per logical turn in this 7-day bucket (`null` when `turnCount === 0`) */
  avgCostPerTurnUsd: number | null
  /** Prompt cache hit rate (`cacheRead / (input + cacheRead)`) in `0..1`, or `null` when no input/cacheRead activity */
  cacheHitRate: number | null
  /** Reasoning token share (`reasoning / output`) in `0..1`, or `null` when `outputTokens === 0` */
  reasoningShare: number | null
  /** Distinct active organization members in this 7-day bucket */
  activeMemberCount: number
  /** Per-active-member tokens (`Math.round(totalTokens / activeMemberCount)`), or `0` when `activeMemberCount === 0` */
  perCapitaTokens: number
  /** Sum of reliable (30m-capped) turn durations in milliseconds in this 7-day bucket */
  totalTurnDurationMs: number
  /** Distinct organization members contributing >= 1 reliable-duration turn in this 7-day bucket */
  activeTurnDurationMemberCount: number
  /** Per-capita reliable agent runtime in milliseconds (`null` when `activeTurnDurationMemberCount === 0`) */
  perCapitaAgentDurationMs: number | null
}

/**
 * Response payload for `GET /api/v1/analytics/trends/organizations/:id`.
 * Internal to organization members only; aggregates trailing 52 rolling 7-day buckets (364 days).
 */
export interface OrganizationTrendsResponse {
  organization: {
    id: number
    slug: string
    name: string
    avatarUrl: string | null
    role: OrganizationRole
    memberCount: number
  }
  generatedAt: string
  tzOffsetMinutes: number
  timeRange: TelemetryTimeRange
  weekCount: number
  bucketDays: number
  summary: OrganizationTrendsSummary
  models: OrganizationTrendsStackedSeries
  harnesses: OrganizationTrendsStackedSeries
  reasoningEfforts: OrganizationTrendsStackedSeries
  weeklyPoints: OrganizationTrendsWeeklyPoint[]
}
