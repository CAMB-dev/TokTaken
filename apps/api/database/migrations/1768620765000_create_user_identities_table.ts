import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'user_identities'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('user_id')
        .notNullable()
        .unsigned()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')

      table.string('provider', 32).notNullable()
      table.string('provider_account_id', 255).notNullable()
      table.string('display_name', 120).nullable()
      table.string('email', 254).nullable()
      table.string('phone_number', 32).nullable()
      table.string('avatar_url', 2048).nullable()
      table.jsonb('raw_profile').nullable()
      table.timestamp('last_login_at').nullable()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()

      table.unique(['provider', 'provider_account_id'])
      table.index(['user_id'])
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
