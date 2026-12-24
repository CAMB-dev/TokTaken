import type { AnalyticsScopeType } from '../scope/scope.js'

/**
 * Granularity of a token telemetry event reported by a harness.
 * - `request`: Individual LLM API call / model invocation.
 * - `turn`: Logical agent turn / user-assistant exchange (may aggregate multiple requests).
 */
export type TelemetryGranularity = 'request' | 'turn'

export type TelemetryEventStatus = 'ok' | 'error' | 'cancelled' | 'timeout'

export interface TokenUsageMetrics {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  reasoningTokens: number
  totalTokens: number
}

export interface CostMetrics {
  inputCostUsd: number
  outputCostUsd: number
  cacheReadCostUsd: number
  cacheWriteCostUsd: number
  totalCostUsd: number
}

/**
 * Storage-agnostic canonical telemetry event record.
 * Kept flat and append-only friendly so it maps cleanly to both
 * PostgreSQL/TimescaleDB partitioned tables and Apache Doris DUPLICATE KEY tables.
 */
export interface TelemetryEventInput {
  /** Client/harness-generated idempotency UUIDv7 or ULID */
  eventId: string
  /** ISO-8601 UTC timestamp when the request or turn completed */
  occurredAt: string
  scopeType?: AnalyticsScopeType
  scopeId?: string
  /**
   * Identifier of the registered Device that reported this telemetry event.
   * When ingested via a device key, the server authoritatively stamps `deviceId`
   * from the authenticated device record.
   */
  deviceId?: string
  projectKey: string
  harnessId: string
  harnessVersion?: string
  sessionId?: string
  traceId?: string
  turnId?: string
  requestId?: string
  granularity: TelemetryGranularity
  provider: string
  model: string
  status: TelemetryEventStatus
  latencyMs?: number
  ttftMs?: number
  usage: TokenUsageMetrics
  cost?: CostMetrics
  tags?: Record<string, string>
}

export interface TelemetryEventRecord extends TelemetryEventInput {
  ingestedAt: string
}

export interface TelemetryIngestBatchRequest {
  events: TelemetryEventInput[]
}

export interface TelemetryIngestBatchResponse {
  accepted: number
  rejected: number
  driver: string
}
