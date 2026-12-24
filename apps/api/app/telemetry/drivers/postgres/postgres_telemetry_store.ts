import db from '@adonisjs/lucid/services/db'
import type { PostgresTelemetryDriverConfig } from '#config/telemetry'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import {
  BUCKET_INTERVAL_SECONDS,
  assertSafeTableName,
  buildRequestWhereClause,
  buildTurnWhereClause,
  getDimensionExpression,
  isValidRequestType,
  parseCacheWriteByTtl,
  toIsoString,
  toNullableIsoString,
  toNullableRoundedNumber,
  toSafeNumber,
} from '#telemetry/drivers/postgres/postgres_query_builder'
import type {
  HealthDependencyStatus,
  TelemetryBreakdownItem,
  TelemetryBreakdownQuery,
  TelemetryFilterValues,
  TelemetryFilterValuesQuery,
  TelemetryRecentTurnItem,
  TelemetryRecentTurnsQuery,
  TelemetryRequestRecord,
  TelemetryRequestType,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
  TelemetryTurnIngestRecord,
  TelemetryTurnIngestResponse,
  TelemetryTurnRecord,
} from '@toktaken/shared'

const REQUEST_INSERT_CHUNK_SIZE = 100
const DEFAULT_BREAKDOWN_LIMIT = 12
const DEFAULT_RECENT_TURNS_LIMIT = 20

/**
 * PostgreSQL adapter for the pluggable telemetry store (standard PG 16/17 SQL,
 * zero TimescaleDB dependency, zero cross-plane JOINs to control-plane tables).
 *
 * All PostgreSQL-specific SQL (`extract(epoch ...)`, `to_timestamp`, `FILTER (WHERE ...)`,
 * `LATERAL jsonb_each_text`, `ON CONFLICT`, JSONB serialization, bulk inserts) MUST stay
 * strictly encapsulated inside `app/telemetry/drivers/postgres/`.
 */
export default class PostgresTelemetryStore extends TelemetryStoreContract {
  readonly driverName = 'postgres' as const
  private readonly safeTurnsTable: string
  private readonly safeRequestsTable: string

  constructor(private readonly config: PostgresTelemetryDriverConfig) {
    super()
    this.safeTurnsTable = assertSafeTableName(this.config.turnsTable)
    this.safeRequestsTable = assertSafeTableName(this.config.requestsTable)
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

  async querySummary(query: TelemetrySummaryQuery): Promise<TelemetrySummaryMetrics> {
    const connection = db.connection(this.config.connection)
    const requestWhere = buildRequestWhereClause(query.timeRange, query.filters)
    const turnWhere = buildTurnWhereClause(query.timeRange, query.filters, this.safeRequestsTable)

    const [summaryResult, ttlResult, turnDurationResult] = await Promise.all([
      connection.rawQuery(
        `
        SELECT
          COUNT(*)::bigint AS request_count,
          COUNT(DISTINCT concat_ws(':', device_id::text, session_id, turn_id))::bigint AS turn_count,
          COUNT(*) FILTER (WHERE status <> 'ok')::bigint AS error_count,
          COALESCE(SUM(input_tokens), 0)::bigint AS input_tokens,
          COALESCE(SUM(output_tokens), 0)::bigint AS output_tokens,
          COALESCE(SUM(cache_read_tokens), 0)::bigint AS cache_read_tokens,
          COALESCE(SUM(cache_write_tokens), 0)::bigint AS cache_write_tokens,
          COALESCE(SUM(reasoning_tokens), 0)::bigint AS reasoning_tokens,
          COALESCE(SUM(total_tokens), 0)::bigint AS total_tokens,
          AVG(duration_ms)::double precision AS avg_latency_ms,
          AVG(ttft_ms)::double precision AS avg_ttft_ms
        FROM ${this.safeRequestsTable}
        WHERE ${requestWhere.sql}
        `,
        requestWhere.bindings
      ),
      connection.rawQuery(
        `
        SELECT
          kv.key AS ttl_key,
          COALESCE(SUM(kv.value::bigint), 0)::bigint AS tokens
        FROM ${this.safeRequestsTable}
        CROSS JOIN LATERAL jsonb_each_text(cache_write_by_ttl) AS kv(key, value)
        WHERE ${requestWhere.sql}
        GROUP BY kv.key
        ORDER BY kv.key ASC
        `,
        requestWhere.bindings
      ),
      connection.rawQuery(
        `
        SELECT
          AVG(t.duration_ms)::double precision AS avg_turn_duration_ms
        FROM ${this.safeTurnsTable} t
        WHERE ${turnWhere.sql}
        `,
        turnWhere.bindings
      ),
    ])

    const row = (summaryResult.rows?.[0] ?? {}) as Record<string, unknown>
    const requestCount = toSafeNumber(row.request_count)
    const cacheWriteByTtl: Record<string, number> = {}

    for (const ttlRow of (ttlResult.rows ?? []) as Array<Record<string, unknown>>) {
      const key = String(ttlRow.ttl_key ?? '')
      const tokens = toSafeNumber(ttlRow.tokens)
      if (key && tokens > 0) {
        cacheWriteByTtl[key] = tokens
      }
    }

    const turnDurationRow = (turnDurationResult.rows?.[0] ?? {}) as Record<string, unknown>

    return {
      eventCount: requestCount,
      requestCount,
      turnCount: toSafeNumber(row.turn_count),
      errorCount: toSafeNumber(row.error_count),
      inputTokens: toSafeNumber(row.input_tokens),
      outputTokens: toSafeNumber(row.output_tokens),
      cacheReadTokens: toSafeNumber(row.cache_read_tokens),
      cacheWriteTokens: toSafeNumber(row.cache_write_tokens),
      cacheWriteByTtl,
      reasoningTokens: toSafeNumber(row.reasoning_tokens),
      totalTokens: toSafeNumber(row.total_tokens),
      totalCostUsd: 0,
      avgLatencyMs: toNullableRoundedNumber(row.avg_latency_ms),
      avgTtftMs: toNullableRoundedNumber(row.avg_ttft_ms),
      avgTurnDurationMs: toNullableRoundedNumber(turnDurationRow.avg_turn_duration_ms),
    }
  }

  async queryTimeSeries(query: TelemetryTimeSeriesQuery): Promise<TelemetryTimeSeriesPoint[]> {
    const connection = db.connection(this.config.connection)
    const bucketSeconds = BUCKET_INTERVAL_SECONDS[query.bucket]
    const requestWhere = buildRequestWhereClause(query.timeRange, query.filters)

    const result = await connection.rawQuery(
      `
      SELECT
        to_timestamp(floor(extract(epoch from occurred_at) / ?) * ?) AS bucket_start,
        COUNT(*)::bigint AS request_count,
        COUNT(DISTINCT concat_ws(':', device_id::text, session_id, turn_id))::bigint AS turn_count,
        COUNT(*) FILTER (WHERE status <> 'ok')::bigint AS error_count,
        COALESCE(SUM(input_tokens), 0)::bigint AS input_tokens,
        COALESCE(SUM(output_tokens), 0)::bigint AS output_tokens,
        COALESCE(SUM(cache_read_tokens), 0)::bigint AS cache_read_tokens,
        COALESCE(SUM(cache_write_tokens), 0)::bigint AS cache_write_tokens,
        COALESCE(SUM(reasoning_tokens), 0)::bigint AS reasoning_tokens,
        COALESCE(SUM(total_tokens), 0)::bigint AS total_tokens,
        AVG(duration_ms)::double precision AS avg_latency_ms,
        AVG(ttft_ms)::double precision AS avg_ttft_ms
      FROM ${this.safeRequestsTable}
      WHERE ${requestWhere.sql}
      GROUP BY 1
      ORDER BY 1 ASC
      `,
      [bucketSeconds, bucketSeconds, ...requestWhere.bindings]
    )

    return ((result.rows ?? []) as Array<Record<string, unknown>>).map((row) => {
      const requestCount = toSafeNumber(row.request_count)
      return {
        bucketStart: toIsoString(row.bucket_start),
        dimensions: {},
        eventCount: requestCount,
        requestCount,
        turnCount: toSafeNumber(row.turn_count),
        errorCount: toSafeNumber(row.error_count),
        inputTokens: toSafeNumber(row.input_tokens),
        outputTokens: toSafeNumber(row.output_tokens),
        cacheReadTokens: toSafeNumber(row.cache_read_tokens),
        cacheWriteTokens: toSafeNumber(row.cache_write_tokens),
        reasoningTokens: toSafeNumber(row.reasoning_tokens),
        totalTokens: toSafeNumber(row.total_tokens),
        totalCostUsd: 0,
        avgLatencyMs: toNullableRoundedNumber(row.avg_latency_ms),
        avgTtftMs: toNullableRoundedNumber(row.avg_ttft_ms),
      }
    })
  }

  async queryBreakdown(query: TelemetryBreakdownQuery): Promise<TelemetryBreakdownItem[]> {
    const connection = db.connection(this.config.connection)
    const dimExpr = getDimensionExpression(query.dimension)
    const limit = Math.max(1, Math.min(100, query.limit ?? DEFAULT_BREAKDOWN_LIMIT))
    const requestWhere = buildRequestWhereClause(query.timeRange, query.filters)

    const result = await connection.rawQuery(
      `
      SELECT
        ${dimExpr} AS dim_key,
        COUNT(*)::bigint AS request_count,
        COUNT(DISTINCT concat_ws(':', device_id::text, session_id, turn_id))::bigint AS turn_count,
        COUNT(*) FILTER (WHERE status <> 'ok')::bigint AS error_count,
        COALESCE(SUM(input_tokens), 0)::bigint AS input_tokens,
        COALESCE(SUM(output_tokens), 0)::bigint AS output_tokens,
        COALESCE(SUM(cache_read_tokens), 0)::bigint AS cache_read_tokens,
        COALESCE(SUM(cache_write_tokens), 0)::bigint AS cache_write_tokens,
        COALESCE(SUM(reasoning_tokens), 0)::bigint AS reasoning_tokens,
        COALESCE(SUM(total_tokens), 0)::bigint AS total_tokens,
        AVG(duration_ms)::double precision AS avg_latency_ms,
        AVG(ttft_ms)::double precision AS avg_ttft_ms
      FROM ${this.safeRequestsTable}
      WHERE ${requestWhere.sql}
      GROUP BY 1
      ORDER BY total_tokens DESC, dim_key ASC
      LIMIT ?
      `,
      [...requestWhere.bindings, limit]
    )

    const rows = (result.rows ?? []) as Array<Record<string, unknown>>
    if (rows.length === 0) {
      return []
    }

    const keys = rows.map((row) => String(row.dim_key ?? ''))
    const keyPlaceholders = keys.map(() => '?').join(', ')

    const ttlResult = await connection.rawQuery(
      `
      SELECT
        ${dimExpr} AS dim_key,
        kv.key AS ttl_key,
        COALESCE(SUM(kv.value::bigint), 0)::bigint AS tokens
      FROM ${this.safeRequestsTable}
      CROSS JOIN LATERAL jsonb_each_text(cache_write_by_ttl) AS kv(key, value)
      WHERE ${requestWhere.sql}
        AND (${dimExpr}) IN (${keyPlaceholders})
      GROUP BY 1, kv.key
      ORDER BY 1 ASC, kv.key ASC
      `,
      [...requestWhere.bindings, ...keys]
    )

    const ttlByDimKey = new Map<string, Record<string, number>>()
    for (const ttlRow of (ttlResult.rows ?? []) as Array<Record<string, unknown>>) {
      const dimKey = String(ttlRow.dim_key ?? '')
      const ttlKey = String(ttlRow.ttl_key ?? '')
      const tokens = toSafeNumber(ttlRow.tokens)
      if (!ttlKey || tokens <= 0) {
        continue
      }
      const bucket = ttlByDimKey.get(dimKey) ?? {}
      bucket[ttlKey] = tokens
      ttlByDimKey.set(dimKey, bucket)
    }

    return rows.map((row) => {
      const key = String(row.dim_key ?? '')
      return {
        key,
        requestCount: toSafeNumber(row.request_count),
        turnCount: toSafeNumber(row.turn_count),
        errorCount: toSafeNumber(row.error_count),
        inputTokens: toSafeNumber(row.input_tokens),
        outputTokens: toSafeNumber(row.output_tokens),
        cacheReadTokens: toSafeNumber(row.cache_read_tokens),
        cacheWriteTokens: toSafeNumber(row.cache_write_tokens),
        cacheWriteByTtl: ttlByDimKey.get(key) ?? {},
        reasoningTokens: toSafeNumber(row.reasoning_tokens),
        totalTokens: toSafeNumber(row.total_tokens),
        avgLatencyMs: toNullableRoundedNumber(row.avg_latency_ms),
        avgTtftMs: toNullableRoundedNumber(row.avg_ttft_ms),
      }
    })
  }

  async queryRecentTurns(query: TelemetryRecentTurnsQuery): Promise<TelemetryRecentTurnItem[]> {
    const connection = db.connection(this.config.connection)
    const limit = Math.max(1, Math.min(100, query.limit ?? DEFAULT_RECENT_TURNS_LIMIT))
    const turnWhere = buildTurnWhereClause(query.timeRange, query.filters, this.safeRequestsTable)

    const result = await connection.rawQuery(
      `
      SELECT
        t.turn_id,
        t.session_id,
        t.device_id::text AS device_id,
        t.harness,
        t.harness_version,
        t.project_key,
        t.status,
        t.started_at,
        t.ended_at,
        t.duration_ms,
        t.request_count,
        t.error_request_count,
        t.input_tokens,
        t.output_tokens,
        t.cache_read_tokens,
        t.cache_write_tokens,
        t.cache_write_by_ttl,
        t.reasoning_tokens,
        t.total_tokens
      FROM ${this.safeTurnsTable} t
      WHERE ${turnWhere.sql}
      ORDER BY t.ended_at DESC, t.turn_id DESC
      LIMIT ?
      `,
      [...turnWhere.bindings, limit]
    )

    const rows = (result.rows ?? []) as Array<Record<string, unknown>>
    if (rows.length === 0) {
      return []
    }

    const tuplePlaceholders = rows.map(() => '(?, ?, ?)').join(', ')
    const tupleBindings: string[] = []
    for (const row of rows) {
      tupleBindings.push(String(row.device_id), String(row.session_id), String(row.turn_id))
    }

    const modelsResult = await connection.rawQuery(
      `
      SELECT DISTINCT
        r.device_id::text AS device_id,
        r.session_id,
        r.turn_id,
        r.model
      FROM ${this.safeRequestsTable} r
      WHERE (r.device_id::text, r.session_id, r.turn_id) IN (${tuplePlaceholders})
      ORDER BY r.model ASC
      `,
      tupleBindings
    )

    const modelsByTurn = new Map<string, string[]>()
    for (const modelRow of (modelsResult.rows ?? []) as Array<Record<string, unknown>>) {
      const compositeKey = `${String(modelRow.device_id)}:${String(modelRow.session_id)}:${String(modelRow.turn_id)}`
      const model = String(modelRow.model ?? '').trim()
      if (!model) {
        continue
      }
      const list = modelsByTurn.get(compositeKey) ?? []
      list.push(model)
      modelsByTurn.set(compositeKey, list)
    }

    return rows.map((row) => {
      const deviceId = String(row.device_id)
      const sessionId = String(row.session_id)
      const turnId = String(row.turn_id)
      const compositeKey = `${deviceId}:${sessionId}:${turnId}`

      return {
        turnId,
        sessionId,
        deviceId,
        harness: String(row.harness ?? ''),
        harnessVersion: row.harness_version ? String(row.harness_version) : null,
        projectKey: row.project_key ? String(row.project_key) : null,
        status: String(row.status ?? 'completed'),
        startedAt: toNullableIsoString(row.started_at),
        endedAt: toIsoString(row.ended_at),
        durationMs: toSafeNumber(row.duration_ms),
        requestCount: toSafeNumber(row.request_count),
        errorRequestCount: toSafeNumber(row.error_request_count),
        models: modelsByTurn.get(compositeKey) ?? [],
        inputTokens: toSafeNumber(row.input_tokens),
        outputTokens: toSafeNumber(row.output_tokens),
        cacheReadTokens: toSafeNumber(row.cache_read_tokens),
        cacheWriteTokens: toSafeNumber(row.cache_write_tokens),
        cacheWriteByTtl: parseCacheWriteByTtl(row.cache_write_by_ttl),
        reasoningTokens: toSafeNumber(row.reasoning_tokens),
        totalTokens: toSafeNumber(row.total_tokens),
      }
    })
  }

  async queryFilterValues(query: TelemetryFilterValuesQuery): Promise<TelemetryFilterValues> {
    const connection = db.connection(this.config.connection)
    const requestWhere = buildRequestWhereClause(query.timeRange, query.filters)

    const result = await connection.rawQuery(
      `
      WITH scoped AS (
        SELECT
          device_id::text AS device_id,
          harness,
          model,
          request_type,
          reasoning_effort
        FROM ${this.safeRequestsTable}
        WHERE ${requestWhere.sql}
      )
      SELECT 'device' AS kind, device_id AS val FROM scoped WHERE device_id IS NOT NULL
      UNION
      SELECT 'harness' AS kind, harness AS val FROM scoped WHERE harness IS NOT NULL
      UNION
      SELECT 'model' AS kind, model AS val FROM scoped WHERE model IS NOT NULL
      UNION
      SELECT 'request_type' AS kind, request_type AS val FROM scoped WHERE request_type IS NOT NULL
      UNION
      SELECT 'reasoning_effort' AS kind, reasoning_effort AS val FROM scoped WHERE reasoning_effort IS NOT NULL
      ORDER BY kind ASC, val ASC
      `,
      requestWhere.bindings
    )

    const deviceIds: string[] = []
    const harnesses: string[] = []
    const models: string[] = []
    const requestTypes: TelemetryRequestType[] = []
    const reasoningEfforts: string[] = []

    for (const row of (result.rows ?? []) as Array<Record<string, unknown>>) {
      const kind = String(row.kind ?? '')
      const val = String(row.val ?? '')
      if (!val) {
        continue
      }

      if (kind === 'device') {
        deviceIds.push(val)
      } else if (kind === 'harness') {
        harnesses.push(val)
      } else if (kind === 'model') {
        models.push(val)
      } else if (kind === 'request_type' && isValidRequestType(val)) {
        requestTypes.push(val)
      } else if (kind === 'reasoning_effort') {
        reasoningEfforts.push(val)
      }
    }

    return {
      deviceIds,
      harnesses,
      models,
      requestTypes,
      reasoningEfforts,
    }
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
