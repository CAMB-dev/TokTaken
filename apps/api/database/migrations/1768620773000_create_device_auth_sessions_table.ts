import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'device_auth_sessions'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('id').primary()
      table.string('session_token', 96).notNullable().unique()
      table.string('code_challenge', 128).notNullable()
      table.string('suggested_name', 120).nullable()
      table.string('suggested_kind', 32).notNullable().defaultTo('other')
      table.string('client_name', 120).nullable()
      table.string('status', 32).notNullable().defaultTo('pending')

      table
        .integer('approved_by_user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')
      table.uuid('device_id').nullable().references('id').inTable('devices').onDelete('SET NULL')

      table.string('authorization_code_hash', 128).nullable()
      table.text('encrypted_device_key').nullable()
      table.integer('exchange_attempts').notNullable().defaultTo(0)

      table.timestamp('expires_at', { useTz: true }).notNullable()
      table.timestamp('code_expires_at', { useTz: true }).nullable()
      table.timestamp('approved_at', { useTz: true }).nullable()
      table.timestamp('exchanged_at', { useTz: true }).nullable()
      table.timestamp('denied_at', { useTz: true }).nullable()

      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.index(['status', 'expires_at'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
