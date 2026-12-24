import type { ApplicationService } from '@adonisjs/core/types'
import telemetryConfig from '#config/telemetry'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import TelemetryManager from '#telemetry/telemetry_manager'

/**
 * Binds the pluggable telemetry store manager and default TelemetryStoreContract
 * into the AdonisJS IoC container.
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

  async shutdown() {
    if (this.app.container.hasBinding(TelemetryManager)) {
      const manager = await this.app.container.make(TelemetryManager)
      await manager.disposeAll()
    }
  }
}
