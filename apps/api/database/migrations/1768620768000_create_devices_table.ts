import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'devices'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table
        .integer('owner_user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table
        .integer('organization_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('organizations')
        .onDelete('CASCADE')

      table.string('name', 120).notNullable()
      table.string('kind', 32).notNullable()
      table.string('os', 64).nullable()
      table.string('hostname', 255).nullable()
      table.string('description', 500).nullable()
      table.string('status', 32).notNullable().defaultTo('active')

      table.string('key_prefix', 24).notNullable()
      table.string('key_hash', 64).notNullable().unique()
      table.timestamp('key_rotated_at').nullable()
      table.timestamp('last_seen_at').nullable()
      table.string('last_seen_ip', 45).nullable()
      table.timestamp('revoked_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.index(['owner_user_id'])
      table.index(['organization_id'])
      table.index(['status'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
