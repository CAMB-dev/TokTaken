import db from '@adonisjs/lucid/services/db'
import type { PostgresTelemetryDriverConfig } from '#config/telemetry'
import { TelemetryDriverNotImplementedException } from '#exceptions/telemetry_exception'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import type {
  HealthDependencyStatus,
  TelemetryEventRecord,
  TelemetryIngestBatchResponse,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
} from '@toktaken/shared'

/**
 * PostgreSQL / TimescaleDB adapter for the pluggable telemetry store.
 *
 * All PostgreSQL-specific SQL (partitioning, TimescaleDB `time_bucket`, `date_trunc`,
 * COPY / bulk upsert) MUST stay strictly encapsulated inside `app/telemetry/drivers/postgres/`.
 */
export default class PostgresTelemetryStore extends TelemetryStoreContract {
  readonly driverName = 'postgres' as const

  constructor(private readonly config: PostgresTelemetryDriverConfig) {
    super()
  }

  async ingestBatch(_events: TelemetryEventRecord[]): Promise<TelemetryIngestBatchResponse> {
    throw new TelemetryDriverNotImplementedException(this.driverName, 'ingestBatch')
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
}
