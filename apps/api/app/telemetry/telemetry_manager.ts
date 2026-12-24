import type { TelemetryConfig } from '#config/telemetry'
import { TelemetryDriverNotFoundException } from '#exceptions/telemetry_exception'
import type { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import DorisTelemetryStore from '#telemetry/drivers/doris/doris_telemetry_store'
import PostgresTelemetryStore from '#telemetry/drivers/postgres/postgres_telemetry_store'

export type TelemetryDriverFactory = () => TelemetryStoreContract

/**
 * Registry and lifecycle manager for pluggable telemetry storage drivers.
 * Supports built-in drivers (`postgres`, `doris`) and runtime extension via `extend()`.
 */
export default class TelemetryManager {
  readonly #factories = new Map<string, TelemetryDriverFactory>()
  readonly #instances = new Map<string, TelemetryStoreContract>()

  constructor(private readonly config: TelemetryConfig) {
    this.extend('postgres', () => new PostgresTelemetryStore(this.config.drivers.postgres))
    this.extend('doris', () => new DorisTelemetryStore(this.config.drivers.doris))
  }

  get defaultDriverName(): string {
    return this.config.default
  }

  /**
   * Register or override a telemetry store driver factory.
   * Useful for custom engines, dual-write migration adapters, or test doubles.
   */
  extend(name: string, factory: TelemetryDriverFactory): this {
    this.#factories.set(name, factory)
    this.#instances.delete(name)
    return this
  }

  /**
   * Resolve a singleton driver instance by name (defaults to `TELEMETRY_STORE_DRIVER`).
   */
  use(driverName?: string): TelemetryStoreContract {
    const resolvedName = driverName ?? this.config.default
    const cached = this.#instances.get(resolvedName)
    if (cached) {
      return cached
    }

    const factory = this.#factories.get(resolvedName)
    if (!factory) {
      throw new TelemetryDriverNotFoundException(resolvedName)
    }

    const instance = factory()
    this.#instances.set(resolvedName, instance)
    return instance
  }

  listRegisteredDrivers(): string[] {
    return Array.from(this.#factories.keys())
  }

  async disposeAll(): Promise<void> {
    const disposals = Array.from(this.#instances.values()).map((driver) => driver.dispose())
    await Promise.allSettled(disposals)
    this.#instances.clear()
  }
}
