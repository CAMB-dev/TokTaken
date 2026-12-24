import { inject } from '@adonisjs/core'
import type { AuthenticatedDeviceContext } from '#dtos/device_dto'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import type {
  TelemetryEventInput,
  TelemetryEventRecord,
  TelemetryIngestBatchResponse,
} from '@toktaken/shared'

/**
 * Application service responsible for normalizing and ingesting real-time
 * per-request and per-turn token usage telemetry reported by harnesses.
 *
 * Depends strictly on `TelemetryStoreContract`, making it completely agnostic
 * to whether events are persisted into PostgreSQL/TimescaleDB or Apache Doris.
 */
@inject()
export default class TelemetryIngestService {
  constructor(private readonly telemetryStore: TelemetryStoreContract) {}

  async ingestBatch(
    events: TelemetryEventInput[],
    deviceContext?: AuthenticatedDeviceContext
  ): Promise<TelemetryIngestBatchResponse> {
    if (events.length === 0) {
      return {
        accepted: 0,
        rejected: 0,
        driver: this.telemetryStore.driverName,
      }
    }

    const ingestedAt = new Date().toISOString()
    const normalized: TelemetryEventRecord[] = events.map((event) => ({
      ...event,
      ...(deviceContext
        ? {
            deviceId: deviceContext.deviceId,
            scopeType: deviceContext.scopeType,
            scopeId: deviceContext.scopeId,
          }
        : {}),
      ingestedAt,
    }))

    return this.telemetryStore.ingestBatch(normalized)
  }
}
