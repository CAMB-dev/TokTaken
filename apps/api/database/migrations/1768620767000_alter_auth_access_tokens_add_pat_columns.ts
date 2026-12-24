import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'auth_access_tokens'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('token_prefix', 24).nullable()
      table
        .integer('organization_id')
        .nullable()
        .unsigned()
        .references('id')
        .inTable('organizations')
        .onDelete('CASCADE')

      table.index(['organization_id'])
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropIndex(['organization_id'])
      table.dropColumn('organization_id')
      table.dropColumn('token_prefix')
    })
  }
}
