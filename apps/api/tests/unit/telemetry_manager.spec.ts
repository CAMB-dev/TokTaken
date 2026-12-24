import { test } from '@japa/runner'
import type { TelemetryConfig } from '#config/telemetry'
import { TelemetryDriverNotFoundException } from '#exceptions/telemetry_exception'
import TelemetryIngestService from '#services/telemetry_ingest_service'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import TelemetryManager from '#telemetry/telemetry_manager'
import type {
  HealthDependencyStatus,
  TelemetryEventInput,
  TelemetryEventRecord,
  TelemetryIngestBatchResponse,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
} from '@toktaken/shared'

class InMemoryTelemetryStore extends TelemetryStoreContract {
  readonly driverName = 'memory'
  readonly ingested: TelemetryEventRecord[] = []

  async ingestBatch(events: TelemetryEventRecord[]): Promise<TelemetryIngestBatchResponse> {
    this.ingested.push(...events)
    return {
      accepted: events.length,
      rejected: 0,
      driver: this.driverName,
    }
  }

  async queryTimeSeries(_query: TelemetryTimeSeriesQuery): Promise<TelemetryTimeSeriesPoint[]> {
    return []
  }

  async querySummary(_query: TelemetrySummaryQuery): Promise<TelemetrySummaryMetrics> {
    return {
      eventCount: this.ingested.length,
      requestCount: 0,
      turnCount: 0,
      errorCount: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      reasoningTokens: 0,
      totalTokens: 0,
      totalCostUsd: 0,
      avgLatencyMs: null,
    }
  }

  async healthCheck(): Promise<HealthDependencyStatus> {
    return {
      status: 'up',
      driver: this.driverName,
    }
  }
}

const sampleConfig: TelemetryConfig = {
  default: 'postgres',
  drivers: {
    postgres: {
      connection: 'pg',
      eventsTable: 'telemetry_events',
      enableTimescaleExtensions: true,
    },
    doris: {
      mysqlPort: 9030,
      database: 'toktaken_telemetry',
      eventsTable: 'telemetry_events',
    },
  },
}

test.group('Pluggable TelemetryManager & TelemetryIngestService', () => {
  test('registers built-in postgres and doris drivers and supports runtime extension', async ({
    assert,
  }) => {
    const manager = new TelemetryManager(sampleConfig)

    assert.includeMembers(manager.listRegisteredDrivers(), ['postgres', 'doris'])
    assert.equal(manager.use().driverName, 'postgres')
    assert.equal(manager.use('doris').driverName, 'doris')

    manager.extend('memory', () => new InMemoryTelemetryStore())
    assert.equal(manager.use('memory').driverName, 'memory')
  })

  test('throws TelemetryDriverNotFoundException for unknown drivers', async ({ assert }) => {
    const manager = new TelemetryManager(sampleConfig)

    assert.throws(() => manager.use('clickhouse'), TelemetryDriverNotFoundException)
  })

  test('TelemetryIngestService delegates seamlessly to any TelemetryStoreContract implementation', async ({
    assert,
  }) => {
    const store = new InMemoryTelemetryStore()
    const service = new TelemetryIngestService(store)

    const sampleEvent: TelemetryEventInput = {
      eventId: 'evt-01',
      occurredAt: '2026-12-24T12:00:00.000Z',
      projectKey: 'toktaken-core',
      harnessId: 'agent-harness-01',
      granularity: 'request',
      provider: 'anthropic',
      model: 'claude-sonnet-4',
      status: 'ok',
      latencyMs: 420,
      usage: {
        inputTokens: 1200,
        outputTokens: 350,
        cacheReadTokens: 800,
        cacheWriteTokens: 0,
        reasoningTokens: 0,
        totalTokens: 2350,
      },
    }

    const response = await service.ingestBatch([sampleEvent])

    assert.equal(response.accepted, 1)
    assert.equal(response.rejected, 0)
    assert.equal(response.driver, 'memory')
    assert.lengthOf(store.ingested, 1)
    assert.isString(store.ingested[0]?.ingestedAt)
  })
})
