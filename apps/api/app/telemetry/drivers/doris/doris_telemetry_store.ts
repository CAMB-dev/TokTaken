import type { DorisTelemetryDriverConfig } from '#config/telemetry'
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
 * Apache Doris adapter skeleton for the pluggable telemetry store.
 *
 * Planned architecture when migrating OLAP / time-series storage to Apache Doris:
 * - Write path (`ingestBatch`): HTTP Stream Load (JSON / NDJSON batching) against `feHttpUrl`
 *   targeting a DUPLICATE KEY / partitioned `telemetry_events` table.
 * - Read path (`queryTimeSeries`, `querySummary`): MySQL-protocol pool against
 *   `mysqlHost:mysqlPort` using Doris analytical functions and rollups / materialized views.
 */
export default class DorisTelemetryStore extends TelemetryStoreContract {
  readonly driverName = 'doris' as const

  constructor(private readonly config: DorisTelemetryDriverConfig) {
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
    const isConfigured = Boolean(this.config.feHttpUrl && this.config.mysqlHost)
    return {
      status: 'degraded',
      driver: this.driverName,
      message: isConfigured
        ? 'Apache Doris driver is registered as a plug-in skeleton and awaiting implementation.'
        : 'Apache Doris driver is not configured (set DORIS_FE_HTTP_URL and DORIS_MYSQL_HOST).',
    }
  }
}
