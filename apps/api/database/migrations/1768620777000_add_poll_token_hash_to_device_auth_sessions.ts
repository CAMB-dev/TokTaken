import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'device_auth_sessions'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('poll_token_hash', 128).nullable().unique()
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('poll_token_hash')
    })
  }
}
