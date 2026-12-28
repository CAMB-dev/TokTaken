import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import ModelPricingService from '#services/model_pricing_service'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

export default class TelemetryReprice extends BaseCommand {
  static commandName = 'telemetry:reprice'
  static description =
    'Recompute cost_nano_usd and cache_savings_nano_usd on historical telemetry rows and refresh rollups'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.string({
    description: 'Optional model prefix filter (e.g. claude-sonnet-4)',
  })
  declare model?: string

  @flags.string({
    description: 'Optional inclusive UTC start ISO-8601 timestamp',
  })
  declare from?: string

  @flags.string({
    description: 'Optional exclusive UTC end ISO-8601 timestamp',
  })
  declare to?: string

  @flags.boolean({
    default: true,
    showNegatedVariantInHelp: true,
    description: 'Immediately flush affected dirty rollups after repricing',
  })
  declare flush: boolean

  async run() {
    if (this.from !== undefined && Number.isNaN(Date.parse(this.from))) {
      this.logger.error(`Invalid --from ISO timestamp: "${this.from}".`)
      this.exitCode = 1
      return
    }

    if (this.to !== undefined && Number.isNaN(Date.parse(this.to))) {
      this.logger.error(`Invalid --to ISO timestamp: "${this.to}".`)
      this.exitCode = 1
      return
    }

    const [telemetryStore, pricingService] = await Promise.all([
      this.app.container.make(TelemetryStoreContract),
      this.app.container.make(ModelPricingService),
    ])

    const startedAt = performance.now()
    const result = await telemetryStore.repriceTelemetry({
      modelPrefix: this.model,
      from: this.from,
      to: this.to,
      flush: this.flush ?? true,
      estimateCostNano: (modelName, usage) =>
        pricingService.estimateUsageCostNano(modelName, usage),
    })

    const elapsedMs = Math.round(performance.now() - startedAt)
    this.logger.info(
      `[telemetry:reprice] Scanned ${result.scannedRequests} request(s), updated ${result.updatedRequests} request(s) across ${result.updatedTurns} turn(s), marked ${result.dirtyBucketsMarked} dirty hour bucket(s), flushed ${result.flushedBuckets} bucket(s) in ${elapsedMs}ms.`
    )
  }
}
