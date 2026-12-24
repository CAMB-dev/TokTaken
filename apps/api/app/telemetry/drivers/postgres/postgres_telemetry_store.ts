import db from '@adonisjs/lucid/services/db'
import type { PostgresTelemetryDriverConfig } from '#config/telemetry'
import { TelemetryDriverNotImplementedException } from '#exceptions/telemetry_exception'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import type {
  HealthDependencyStatus,
  TelemetryRequestRecord,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
  TelemetryTurnIngestRecord,
  TelemetryTurnIngestResponse,
  TelemetryTurnRecord,
} from '@toktaken/shared'

const REQUEST_INSERT_CHUNK_SIZE = 100

/**
 * PostgreSQL / TimescaleDB adapter for the pluggable telemetry store.
 *
 * All PostgreSQL-specific SQL (partitioning, TimescaleDB `time_bucket`, `date_trunc`,
 * `ON CONFLICT`, JSONB serialization, bulk inserts) MUST stay strictly encapsulated
 * inside `app/telemetry/drivers/postgres/`.
 */
export default class PostgresTelemetryStore extends TelemetryStoreContract {
  readonly driverName = 'postgres' as const

  constructor(private readonly config: PostgresTelemetryDriverConfig) {
    super()
  }

  async ingestTurn(record: TelemetryTurnIngestRecord): Promise<TelemetryTurnIngestResponse> {
    const { turn, requests } = record

    return db.connection(this.config.connection).transaction(async (trx) => {
      const insertedTurns = await trx
        .knexClient(this.config.turnsTable)
        .insert(this.mapTurnRow(turn))
        .onConflict(['device_id', 'session_id', 'turn_id'])
        .ignore()
        .returning('turn_id')

      if (insertedTurns.length === 0) {
        return {
          turnId: turn.turnId,
          sessionId: turn.sessionId,
          deviceId: turn.deviceId,
          acceptedRequests: 0,
          duplicate: true,
          driver: this.driverName,
        }
      }

      if (requests.length > 0) {
        for (let offset = 0; offset < requests.length; offset += REQUEST_INSERT_CHUNK_SIZE) {
          const chunk = requests
            .slice(offset, offset + REQUEST_INSERT_CHUNK_SIZE)
            .map((req) => this.mapRequestRow(req))

          await trx
            .knexClient(this.config.requestsTable)
            .insert(chunk)
            .onConflict(['device_id', 'session_id', 'turn_id', 'request_id'])
            .ignore()
        }
      }

      return {
        turnId: turn.turnId,
        sessionId: turn.sessionId,
        deviceId: turn.deviceId,
        acceptedRequests: requests.length,
        duplicate: false,
        driver: this.driverName,
      }
    })
  }

  async queryTimeSeries(_query: TelemetryTimeSeriesQuery): Promise<TelemetryTimeSeriesPoint[]> {
    throw new TelemetryDriverNotImplementedException(this.driverName, 'queryTimeSeries')
  }

  async querySummary(_query: TelemetrySummaryQuery): Promise<TelemetrySummaryMetrics> {
    throw new TelemetryDriverNotImplementedException(this.driverName, 'querySummary')
  }

  async healthCheck(): Promise<HealthDependencyStatus> {
    const startedAt = performance.now()
    try {
      const connection = db.connection(this.config.connection)
      await connection.rawQuery('SELECT 1')

      let extensionNote = 'PostgreSQL connected (standard SQL)'
      if (this.config.enableTimescaleExtensions) {
        const result = await connection.rawQuery(
          "SELECT extversion FROM pg_extension WHERE extname = 'timescaledb'"
        )
        const version = result.rows?.[0]?.extversion as string | undefined
        if (version) {
          extensionNote = `PostgreSQL + TimescaleDB ${version} connected`
        }
      }

      return {
        status: 'up',
        driver: this.driverName,
        latencyMs: Math.round(performance.now() - startedAt),
        message: extensionNote,
      }
    } catch (error) {
      return {
        status: 'down',
        driver: this.driverName,
        latencyMs: Math.round(performance.now() - startedAt),
        message: error instanceof Error ? error.message : 'PostgreSQL health check failed',
      }
    }
  }

  private mapTurnRow(turn: TelemetryTurnRecord) {
    return {
      occurred_at: turn.occurredAt,
      ingested_at: turn.ingestedAt,
      device_id: turn.deviceId,
      owner_user_id: turn.ownerUserId,
      organization_id: turn.organizationId,
      scope_type: turn.scopeType,
      scope_id: turn.scopeId,
      session_id: turn.sessionId,
      turn_id: turn.turnId,
      parent_turn_id: turn.parentTurnId,
      harness: turn.harness,
      harness_version: turn.harnessVersion,
      project_key: turn.projectKey,
      status: turn.status,
      started_at: turn.startedAt,
      ended_at: turn.endedAt,
      duration_ms: turn.durationMs,
      request_count: turn.requestCount,
      error_request_count: turn.errorRequestCount,
      input_tokens: turn.usage.inputTokens,
      output_tokens: turn.usage.outputTokens,
      cache_read_tokens: turn.usage.cacheReadTokens,
      cache_write_tokens: turn.usage.cacheWriteTokens,
      cache_write_by_ttl: JSON.stringify(turn.usage.cacheWriteByTtl),
      reasoning_tokens: turn.usage.reasoningTokens,
      total_tokens: turn.usage.totalTokens,
      tags: turn.tags ? JSON.stringify(turn.tags) : null,
    }
  }

  private mapRequestRow(request: TelemetryRequestRecord) {
    return {
      occurred_at: request.occurredAt,
      ingested_at: request.ingestedAt,
      device_id: request.deviceId,
      owner_user_id: request.ownerUserId,
      organization_id: request.organizationId,
      scope_type: request.scopeType,
      scope_id: request.scopeId,
      session_id: request.sessionId,
      turn_id: request.turnId,
      request_id: request.requestId,
      sequence: request.sequence,
      harness: request.harness,
      harness_version: request.harnessVersion,
      project_key: request.projectKey,
      provider: request.provider,
      model: request.model,
      request_type: request.type,
      subagent_role: request.subagentRole,
      reasoning_effort: request.reasoningEffort,
      status: request.status,
      error_code: request.errorCode,
      http_status: request.httpStatus,
      stop_reason: request.stopReason,
      streaming: request.streaming,
      started_at: request.startedAt,
      ttft_ms: request.ttftMs,
      duration_ms: request.durationMs,
      input_tokens: request.usage.inputTokens,
      output_tokens: request.usage.outputTokens,
      cache_read_tokens: request.usage.cacheReadTokens,
      cache_write_tokens: request.usage.cacheWriteTokens,
      cache_write_by_ttl: JSON.stringify(request.usage.cacheWriteByTtl),
      reasoning_tokens: request.usage.reasoningTokens,
      total_tokens: request.usage.totalTokens,
      tags: request.tags ? JSON.stringify(request.tags) : null,
    }
  }
}
