import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import type { HealthDependencyStatus, HealthStatusResponse } from '@toktaken/shared'

@inject()
export default class HealthService {
  constructor(private readonly telemetryStore: TelemetryStoreContract) {}

  async check(): Promise<HealthStatusResponse> {
    const [database, telemetryStore] = await Promise.all([
      this.#checkControlPlaneDatabase(),
      this.telemetryStore.healthCheck(),
    ])

    const isHealthy = database.status === 'up' && telemetryStore.status === 'up'

    return {
      service: 'toktaken-api',
      status: isHealthy ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      telemetryDriver: this.telemetryStore.driverName,
      dependencies: {
        database,
        telemetryStore,
      },
    }
  }

  async #checkControlPlaneDatabase(): Promise<HealthDependencyStatus> {
    const startedAt = performance.now()
    try {
      await db.rawQuery('SELECT 1')
      return {
        status: 'up',
        driver: 'postgres',
        latencyMs: Math.round(performance.now() - startedAt),
      }
    } catch (error) {
      return {
        status: 'down',
        driver: 'postgres',
        latencyMs: Math.round(performance.now() - startedAt),
        message: error instanceof Error ? error.message : 'Database connection failed',
      }
    }
  }
}
