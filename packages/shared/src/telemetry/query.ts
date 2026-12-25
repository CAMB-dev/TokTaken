import type { AnalyticsScopeType, OrganizationRole } from '../scope/scope.js'
import type { TelemetryRequestType } from './turn.js'

export type TelemetryStoreDriverName = 'postgres' | 'doris'

export type TimeBucketInterval = '1m' | '5m' | '15m' | '1h' | '6h' | '1d'

export type TelemetryRangePreset = '24h' | '7d' | '30d'

export type TelemetryDimension =
  | 'ownerUserId'
  | 'deviceId'
  | 'projectKey'
  | 'harness'
  | 'harnessId'
  | 'requestType'
  | 'provider'
  | 'model'
  | 'reasoningEffort'
  | 'status'
  | 'granularity'

export interface TelemetryTimeRange {
  /** Inclusive ISO-8601 UTC start timestamp */
  from: string
  /** Exclusive ISO-8601 UTC end timestamp */
  to: string
}

export interface TelemetryFilter {
  scopeType?: AnalyticsScopeType
  scopeIds?: string[]
  ownerUserIds?: number[]
  deviceIds?: string[]
  sessionIds?: string[]
  projectKeys?: string[]
  harnesses?: string[]
  harnessIds?: string[]
  requestTypes?: TelemetryRequestType[]
  providers?: string[]
  models?: string[]
  reasoningEfforts?: string[]
  granularities?: Array<'request' | 'turn'>
  statuses?: Array<'ok' | 'error' | 'cancelled' | 'timeout'>
}

export interface TelemetryTimeSeriesQuery {
  timeRange: TelemetryTimeRange
  bucket: TimeBucketInterval
  filters?: TelemetryFilter
  groupBy?: TelemetryDimension[]
}

export interface TelemetryTimeSeriesPoint {
  bucketStart: string
  dimensions: Partial<Record<TelemetryDimension, string>>
  eventCount: number
  requestCount?: number
  turnCount?: number
  errorCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  cacheWriteByTtl?: Record<string, number>
  reasoningTokens: number
  totalTokens: number
  totalCostUsd: number
  avgLatencyMs: number | null
  avgTtftMs?: number | null
}

export interface TelemetrySummaryQuery {
  timeRange: TelemetryTimeRange
  filters?: TelemetryFilter
}

export interface TelemetrySummaryMetrics {
  eventCount: number
  requestCount: number
  turnCount: number
  errorCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  cacheWriteByTtl?: Record<string, number>
  reasoningTokens: number
  totalTokens: number
  totalCostUsd: number
  avgLatencyMs: number | null
  avgTtftMs?: number | null
  avgTurnDurationMs?: number | null
}

export interface TelemetryBreakdownQuery {
  timeRange: TelemetryTimeRange
  dimension: TelemetryDimension
  filters?: TelemetryFilter
  limit?: number
}

export interface TelemetryBreakdownItem {
  key: string
  label?: string
  requestCount: number
  turnCount: number
  errorCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  cacheWriteByTtl: Record<string, number>
  reasoningTokens: number
  totalTokens: number
  avgLatencyMs: number | null
  avgTtftMs: number | null
}

export interface TelemetryRecentTurnsQuery {
  timeRange: TelemetryTimeRange
  filters?: TelemetryFilter
  limit?: number
}

export interface TelemetryRecentTurnItem {
  turnId: string
  sessionId: string
  deviceId: string
  deviceName?: string
  deviceKind?: string
  harness: string
  harnessVersion: string | null
  projectKey: string | null
  status: string
  startedAt: string | null
  endedAt: string
  durationMs: number
  requestCount: number
  errorRequestCount: number
  models: string[]
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  cacheWriteByTtl: Record<string, number>
  reasoningTokens: number
  totalTokens: number
}

export interface TelemetryFilterValuesQuery {
  timeRange: TelemetryTimeRange
  filters?: TelemetryFilter
}

export interface TelemetryFilterValues {
  deviceIds: string[]
  harnesses: string[]
  models: string[]
  requestTypes: TelemetryRequestType[]
  reasoningEfforts: string[]
}

export interface TelemetryAnalyticsDeviceOption {
  id: string
  name: string
  kind: string
}

export interface TelemetryAnalyticsFilterOptions {
  devices: TelemetryAnalyticsDeviceOption[]
  harnesses: string[]
  models: string[]
  requestTypes: TelemetryRequestType[]
  reasoningEfforts: string[]
}

export interface PersonalAnalyticsSummary extends TelemetrySummaryMetrics {
  avgTurnDurationMs: number | null
  /** cacheReadTokens / (inputTokens + cacheReadTokens), clamped 0..1 */
  cacheHitRate: number
  /** reasoningTokens / outputTokens, clamped 0..1 */
  reasoningShare: number
  /** errorCount / requestCount, clamped 0..1 */
  errorRate: number
}

export interface PersonalAnalyticsQueryParams {
  range?: TelemetryRangePreset
  bucket?: TimeBucketInterval
  deviceId?: string
  harness?: string
  model?: string
  requestType?: TelemetryRequestType
}

export interface PersonalAnalyticsDashboardResponse {
  range: TelemetryRangePreset
  bucket: TimeBucketInterval
  timeRange: TelemetryTimeRange
  summary: PersonalAnalyticsSummary
  timeSeries: TelemetryTimeSeriesPoint[]
  breakdowns: {
    models: TelemetryBreakdownItem[]
    requestTypes: TelemetryBreakdownItem[]
    harnesses: TelemetryBreakdownItem[]
    devices: TelemetryBreakdownItem[]
    reasoningEfforts: TelemetryBreakdownItem[]
  }
  recentTurns: TelemetryRecentTurnItem[]
  filterOptions: TelemetryAnalyticsFilterOptions
}

export interface OrganizationAnalyticsQueryParams {
  range?: TelemetryRangePreset
  bucket?: TimeBucketInterval
  harness?: string
  model?: string
  requestType?: TelemetryRequestType
}

export interface OrganizationAnalyticsSummary extends PersonalAnalyticsSummary {
  memberCount: number
  activeMemberCount: number
}

export interface OrganizationAnalyticsMemberItem {
  userId: number
  displayName: string
  avatarUrl: string | null
  initials: string
  role: OrganizationRole
  requestCount: number
  turnCount: number
  errorCount: number
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  totalTokens: number
  cacheHitRate: number
  avgLatencyMs: number | null
}

export interface OrganizationAnalyticsFilterOptions {
  harnesses: string[]
  models: string[]
  requestTypes: TelemetryRequestType[]
  reasoningEfforts: string[]
}

export interface OrganizationAnalyticsDashboardResponse {
  organization: {
    id: number
    slug: string
    name: string
    avatarUrl: string | null
    role: OrganizationRole
    memberCount: number
  }
  range: TelemetryRangePreset
  bucket: TimeBucketInterval
  timeRange: TelemetryTimeRange
  summary: OrganizationAnalyticsSummary
  timeSeries: TelemetryTimeSeriesPoint[]
  breakdowns: {
    models: TelemetryBreakdownItem[]
    requestTypes: TelemetryBreakdownItem[]
    harnesses: TelemetryBreakdownItem[]
    reasoningEfforts: TelemetryBreakdownItem[]
  }
  members: OrganizationAnalyticsMemberItem[]
  filterOptions: OrganizationAnalyticsFilterOptions
}
