import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Append-only, flat time-series telemetry fact tables (`telemetry_turns` and `telemetry_requests`).
 * Intentionally defines ZERO foreign keys to control-plane tables (`users`, `organizations`,
 * `devices`) so the analytical plane can be seamlessly migrated to Apache Doris.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('telemetry_turns', (table) => {
      table.timestamp('occurred_at', { useTz: true }).notNullable()
      table.timestamp('ingested_at', { useTz: true }).notNullable()

      table.uuid('device_id').notNullable()
      table.integer('owner_user_id').notNullable()
      table.integer('organization_id').nullable()
      table.string('scope_type', 16).notNullable()
      table.string('scope_id', 64).notNullable()

      table.string('session_id', 128).notNullable()
      table.string('turn_id', 128).notNullable()
      table.string('parent_turn_id', 128).nullable()

      table.string('harness', 64).notNullable()
      table.string('harness_version', 64).nullable()
      table.string('project_key', 128).nullable()
      table.string('status', 32).notNullable()

      table.timestamp('started_at', { useTz: true }).nullable()
      table.timestamp('ended_at', { useTz: true }).notNullable()
      table.integer('duration_ms').notNullable()
      table.integer('request_count').notNullable()
      table.integer('error_request_count').notNullable()

      table.bigInteger('input_tokens').notNullable()
      table.bigInteger('output_tokens').notNullable()
      table.bigInteger('cache_read_tokens').notNullable()
      table.bigInteger('cache_write_tokens').notNullable()
      table.jsonb('cache_write_by_ttl').notNullable().defaultTo('{}')
      table.bigInteger('reasoning_tokens').notNullable()
      table.bigInteger('total_tokens').notNullable()
      table.jsonb('tags').nullable()

      table.unique(['device_id', 'session_id', 'turn_id'], {
        indexName: 'telemetry_turns_idempotency_unique',
      })
      table.index(['occurred_at'])
      table.index(['scope_type', 'scope_id', 'occurred_at'])
      table.index(['device_id', 'occurred_at'])
      table.index(['session_id', 'occurred_at'])
      table.index(['harness', 'occurred_at'])
    })

    this.schema.createTable('telemetry_requests', (table) => {
      table.timestamp('occurred_at', { useTz: true }).notNullable()
      table.timestamp('ingested_at', { useTz: true }).notNullable()

      table.uuid('device_id').notNullable()
      table.integer('owner_user_id').notNullable()
      table.integer('organization_id').nullable()
      table.string('scope_type', 16).notNullable()
      table.string('scope_id', 64).notNullable()

      table.string('session_id', 128).notNullable()
      table.string('turn_id', 128).notNullable()
      table.string('request_id', 128).notNullable()
      table.integer('sequence').notNullable()

      table.string('harness', 64).notNullable()
      table.string('harness_version', 64).nullable()
      table.string('project_key', 128).nullable()

      table.string('provider', 64).nullable()
      table.string('model', 128).notNullable()
      table.string('request_type', 32).notNullable()
      table.string('subagent_role', 64).nullable()
      table.string('reasoning_effort', 32).nullable()

      table.string('status', 32).notNullable()
      table.string('error_code', 64).nullable()
      table.integer('http_status').nullable()
      table.string('stop_reason', 32).nullable()
      table.boolean('streaming').nullable()

      table.timestamp('started_at', { useTz: true }).nullable()
      table.integer('ttft_ms').nullable()
      table.integer('duration_ms').notNullable()

      table.bigInteger('input_tokens').notNullable()
      table.bigInteger('output_tokens').notNullable()
      table.bigInteger('cache_read_tokens').notNullable()
      table.bigInteger('cache_write_tokens').notNullable()
      table.jsonb('cache_write_by_ttl').notNullable().defaultTo('{}')
      table.bigInteger('reasoning_tokens').notNullable()
      table.bigInteger('total_tokens').notNullable()
      table.jsonb('tags').nullable()

      table.unique(['device_id', 'session_id', 'turn_id', 'request_id'], {
        indexName: 'telemetry_requests_idempotency_unique',
      })
      table.index(['occurred_at'])
      table.index(['scope_type', 'scope_id', 'occurred_at'])
      table.index(['device_id', 'occurred_at'])
      table.index(['model', 'occurred_at'])
      table.index(['request_type', 'occurred_at'])
      table.index(['reasoning_effort', 'occurred_at'])
      table.index(['session_id', 'turn_id', 'sequence'])
    })
  }

  async down() {
    this.schema.dropTable('telemetry_requests')
    this.schema.dropTable('telemetry_turns')
  }
}
