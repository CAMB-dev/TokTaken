import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Adds composite `(owner_user_id, occurred_at)` indexes to the flat telemetry fact
 * tables so both personal view (`owner_user_id = ?`) and organization aggregated view
 * (`owner_user_id IN (...)`) run efficiently without cross-plane SQL JOINs.
 */
export default class extends BaseSchema {
  async up() {
    this.schema.alterTable('telemetry_turns', (table) => {
      table.index(['owner_user_id', 'occurred_at'], 'telemetry_turns_owner_user_occurred_idx')
    })

    this.schema.alterTable('telemetry_requests', (table) => {
      table.index(['owner_user_id', 'occurred_at'], 'telemetry_requests_owner_user_occurred_idx')
    })
  }

  async down() {
    this.schema.alterTable('telemetry_requests', (table) => {
      table.dropIndex(
        ['owner_user_id', 'occurred_at'],
        'telemetry_requests_owner_user_occurred_idx'
      )
    })

    this.schema.alterTable('telemetry_turns', (table) => {
      table.dropIndex(['owner_user_id', 'occurred_at'], 'telemetry_turns_owner_user_occurred_idx')
    })
  }
}
