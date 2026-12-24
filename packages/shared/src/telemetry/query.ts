import type { AnalyticsScopeType } from '../scope/scope.js'
import type { TelemetryRequestType } from './turn.js'

export type TelemetryStoreDriverName = 'postgres' | 'doris'

export type TimeBucketInterval = '1m' | '5m' | '15m' | '1h' | '6h' | '1d'

export type TelemetryDimension =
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
}
