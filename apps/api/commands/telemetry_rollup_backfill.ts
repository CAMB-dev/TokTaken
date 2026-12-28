import { BaseCommand, flags } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

export default class TelemetryRollupBackfill extends BaseCommand {
  static commandName = 'telemetry:rollup-backfill'
  static description =
    'Rebuild 1h and 1d pre-aggregated telemetry rollups from raw turn/request fact tables'

  static options: CommandOptions = {
    startApp: true,
  }

  @flags.number({
    flagName: 'user-id',
    description: 'Optional owner user ID to rebuild rollups for',
  })
  declare userId?: number

  @flags.string({
    description: 'Optional inclusive UTC start ISO-8601 timestamp',
  })
  declare from?: string

  @flags.string({
    description: 'Optional exclusive UTC end ISO-8601 timestamp',
  })
  declare to?: string

  async run() {
    if (this.userId !== undefined && (!Number.isInteger(this.userId) || this.userId <= 0)) {
      this.logger.error('--user-id must be a positive integer.')
      this.exitCode = 1
      return
    }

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

    const telemetryStore = await this.app.container.make(TelemetryStoreContract)
    const startedAt = performance.now()
    const result = await telemetryStore.backfillRollups({
      ownerUserId: this.userId,
      from: this.from,
      to: this.to,
    })

    const elapsedMs = Math.round(performance.now() - startedAt)
    this.logger.info(
      `[telemetry:rollup-backfill] Rebuilt ${result.processedHours} UTC hour bucket(s) across ${result.processedUsers} user(s) in ${elapsedMs}ms.`
    )
  }
}
