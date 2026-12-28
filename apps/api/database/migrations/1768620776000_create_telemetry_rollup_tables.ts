import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Creates the 1h/1d dual-cluster telemetry pre-aggregation rollup tables plus
 * user-scoped dirty-bucket queue and revision watermark tables.
 *
 * Intentionally defines ZERO foreign keys to control-plane tables (`users`,
 * `organizations`, `devices`) and excludes `organization_id` from rollup keys
 * so the analytical schema stays 100% portable to Apache Doris.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('telemetry_dirty_buckets', (table) => {
      table.integer('owner_user_id').notNullable()
      table.timestamp('bucket_start', { useTz: true }).notNullable()
      table.timestamp('first_dirty_at', { useTz: true }).notNullable()
      table.timestamp('last_dirty_at', { useTz: true }).notNullable()
      table.bigInteger('revision').notNullable().defaultTo(1)

      table.primary(['owner_user_id', 'bucket_start'], {
        constraintName: 'telemetry_dirty_buckets_pkey',
      })
      table.index(['last_dirty_at', 'bucket_start'], 'telemetry_dirty_buckets_schedule_idx')
    })

    this.schema.createTable('telemetry_user_watermarks', (table) => {
      table.integer('owner_user_id').notNullable()
      table.bigInteger('rollup_revision').notNullable().defaultTo(1)
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.primary(['owner_user_id'], {
        constraintName: 'telemetry_user_watermarks_pkey',
      })
    })

    for (const suffix of ['1h', '1d'] as const) {
      const tableName = `telemetry_turn_rollup_${suffix}`
      this.schema.createTable(tableName, (table) => {
        table.timestamp('bucket_start', { useTz: true }).notNullable()
        table.integer('owner_user_id').notNullable()
        table.uuid('device_id').notNullable()
        table.string('project_key_norm', 128).notNullable()
        table.string('harness', 64).notNullable()
        table.string('status', 32).notNullable()

        table.bigInteger('turn_count').notNullable()
        table.bigInteger('request_count').notNullable()
        table.bigInteger('error_request_count').notNullable()

        table.bigInteger('input_tokens').notNullable()
        table.bigInteger('output_tokens').notNullable()
        table.bigInteger('cache_read_tokens').notNullable()
        table.bigInteger('cache_write_tokens').notNullable()
        table.bigInteger('reasoning_tokens').notNullable()
        table.bigInteger('total_tokens').notNullable()

        table.bigInteger('cost_nano_usd').notNullable()
        table.bigInteger('cache_savings_nano_usd').notNullable()

        table.bigInteger('valid_turn_duration_count').notNullable()
        table.bigInteger('raw_turn_duration_sum_ms').notNullable()
        table.bigInteger('capped_30m_turn_duration_sum_ms').notNullable()

        table.primary(
          ['owner_user_id', 'bucket_start', 'device_id', 'project_key_norm', 'harness', 'status'],
          { constraintName: `${tableName}_pkey` }
        )
        table.index(['bucket_start'], `${tableName}_bucket_idx`)
      })
    }

    for (const suffix of ['1h', '1d'] as const) {
      const tableName = `telemetry_request_rollup_${suffix}`
      this.schema.createTable(tableName, (table) => {
        table.timestamp('bucket_start', { useTz: true }).notNullable()
        table.integer('owner_user_id').notNullable()
        table.uuid('device_id').notNullable()
        table.string('harness', 64).notNullable()
        table.string('provider_norm', 64).notNullable()
        table.string('model', 128).notNullable()
        table.string('request_type', 32).notNullable()
        table.string('reasoning_effort_norm', 32).notNullable()
        table.string('status', 32).notNullable()

        table.bigInteger('request_count').notNullable()
        table.bigInteger('error_count').notNullable()
        table.bigInteger('turn_count').notNullable()

        table.bigInteger('input_tokens').notNullable()
        table.bigInteger('output_tokens').notNullable()
        table.bigInteger('cache_read_tokens').notNullable()
        table.bigInteger('cache_write_tokens').notNullable()
        table.bigInteger('reasoning_tokens').notNullable()
        table.bigInteger('total_tokens').notNullable()

        table.bigInteger('cost_nano_usd').notNullable()
        table.bigInteger('cache_savings_nano_usd').notNullable()

        table.bigInteger('valid_duration_count').notNullable()
        table.bigInteger('valid_duration_sum_ms').notNullable()
        table.bigInteger('valid_ttft_count').notNullable()
        table.bigInteger('valid_ttft_sum_ms').notNullable()
        table.bigInteger('speed_output_tokens_sum').notNullable()
        table.bigInteger('speed_duration_sum_ms').notNullable()

        table.primary(
          [
            'owner_user_id',
            'bucket_start',
            'device_id',
            'harness',
            'provider_norm',
            'model',
            'request_type',
            'reasoning_effort_norm',
            'status',
          ],
          { constraintName: `${tableName}_pkey` }
        )
        table.index(['bucket_start'], `${tableName}_bucket_idx`)
      })
    }

    for (const suffix of ['1h', '1d'] as const) {
      const tableName = `telemetry_turn_model_rollup_${suffix}`
      this.schema.createTable(tableName, (table) => {
        table.timestamp('bucket_start', { useTz: true }).notNullable()
        table.integer('owner_user_id').notNullable()
        table.string('dim_kind', 24).notNullable()
        table.string('harness', 64).notNullable()
        table.string('dim_key', 128).notNullable()
        table.string('secondary_key', 128).notNullable().defaultTo('')

        table.bigInteger('turn_count').notNullable()
        table.bigInteger('valid_turn_duration_count').notNullable()
        table.bigInteger('raw_turn_duration_sum_ms').notNullable()
        table.bigInteger('capped_30m_turn_duration_sum_ms').notNullable()

        table.primary(
          ['owner_user_id', 'bucket_start', 'dim_kind', 'harness', 'dim_key', 'secondary_key'],
          { constraintName: `${tableName}_pkey` }
        )
        table.index(['bucket_start'], `${tableName}_bucket_idx`)
      })
    }

    // Seed dirty buckets for any pre-existing fact rows so historical hours are
    // never half-missing when rolling 1h buckets up into 1d buckets.
    this.defer(async (db) => {
      await db.rawQuery(`
        INSERT INTO telemetry_dirty_buckets (
          owner_user_id,
          bucket_start,
          first_dirty_at,
          last_dirty_at,
          revision
        )
        SELECT DISTINCT
          owner_user_id,
          (date_trunc('hour', occurred_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC') AS bucket_start,
          NOW() - INTERVAL '1 minute' AS first_dirty_at,
          NOW() - INTERVAL '1 minute' AS last_dirty_at,
          1 AS revision
        FROM (
          SELECT owner_user_id, occurred_at FROM telemetry_turns
          UNION ALL
          SELECT owner_user_id, occurred_at FROM telemetry_requests
        ) AS existing_facts
        ON CONFLICT (owner_user_id, bucket_start) DO NOTHING
      `)
    })
  }

  async down() {
    this.schema.dropTable('telemetry_turn_model_rollup_1d')
    this.schema.dropTable('telemetry_turn_model_rollup_1h')
    this.schema.dropTable('telemetry_request_rollup_1d')
    this.schema.dropTable('telemetry_request_rollup_1h')
    this.schema.dropTable('telemetry_turn_rollup_1d')
    this.schema.dropTable('telemetry_turn_rollup_1h')
    this.schema.dropTable('telemetry_user_watermarks')
    this.schema.dropTable('telemetry_dirty_buckets')
  }
}
