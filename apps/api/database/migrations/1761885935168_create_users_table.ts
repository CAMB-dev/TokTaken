import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table.string('display_name', 120).notNullable()
      table.string('email', 254).nullable().unique()
      table.string('phone_number', 32).nullable().unique()
      table.string('avatar_url', 2048).nullable()
      table.string('personal_slug', 64).nullable().unique()

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
