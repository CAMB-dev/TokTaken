import type { ApplicationService } from '@adonisjs/core/types'
import telemetryConfig from '#config/telemetry'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import TelemetryManager from '#telemetry/telemetry_manager'

/**
 * Binds the pluggable telemetry store manager and default TelemetryStoreContract
 * into the AdonisJS IoC container, and manages the optional embedded dirty-rollup
 * background worker for the HTTP web server process.
 */
export default class TelemetryProvider {
  constructor(protected app: ApplicationService) {}

  register() {
    this.app.container.singleton(TelemetryManager, () => {
      return new TelemetryManager(telemetryConfig)
    })

    this.app.container.bind(TelemetryStoreContract, async (resolver) => {
      const manager = await resolver.make(TelemetryManager)
      return manager.use()
    })
  }

  async ready() {
    const workerConfig = telemetryConfig.rollupWorker
    if (!workerConfig?.enabled || this.app.inTest || this.app.getEnvironment() !== 'web') {
      return
    }

    const [store, logger] = await Promise.all([
      this.app.container.make(TelemetryStoreContract),
      this.app.container.make('logger'),
    ])

    store.startEmbeddedRollupWorker({
      intervalMs: workerConfig.intervalMs,
      batchSize: workerConfig.batchSize,
      onError: (error) => {
        logger.error({ err: error }, 'Embedded telemetry rollup worker tick failed')
      },
    })
  }

  async shutdown() {
    if (this.app.container.hasBinding(TelemetryManager)) {
      const manager = await this.app.container.make(TelemetryManager)
      await manager.disposeAll()
    }
  }
}
