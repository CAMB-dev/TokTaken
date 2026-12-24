import type {
  HealthDependencyStatus,
  TelemetryStoreDriverName,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
  TelemetryTurnIngestRecord,
  TelemetryTurnIngestResponse,
} from '@toktaken/shared'

/**
 * Storage-agnostic port for TokTaken's time-series / OLAP telemetry subsystem.
 *
 * All ingestion pipelines and analytical services MUST depend only on this contract
 * (injected via AdonisJS IoC container) so the underlying time-series engine can start
 * on PostgreSQL/TimescaleDB and later swap to Apache Doris (or dual-write during migration)
 * without modifying controllers, validators, or domain services.
 */
export abstract class TelemetryStoreContract {
  abstract readonly driverName: TelemetryStoreDriverName | (string & {})

  /**
   * Append a normalized logical turn aggregate together with its 1..N underlying
   * LLM request observations in an idempotent, append-only manner.
   */
  abstract ingestTurn(record: TelemetryTurnIngestRecord): Promise<TelemetryTurnIngestResponse>

  /**
   * Execute a bucketed time-series analytical query.
   */
  abstract queryTimeSeries(query: TelemetryTimeSeriesQuery): Promise<TelemetryTimeSeriesPoint[]>

  /**
   * Execute a summary KPI aggregation query over a time range.
   */
  abstract querySummary(query: TelemetrySummaryQuery): Promise<TelemetrySummaryMetrics>

  /**
   * Report connectivity and readiness of the backing telemetry store.
   */
  abstract healthCheck(): Promise<HealthDependencyStatus>

  /**
   * Optional graceful shutdown hook for flushing buffers or closing connection pools.
   */
  async dispose(): Promise<void> {}
}
