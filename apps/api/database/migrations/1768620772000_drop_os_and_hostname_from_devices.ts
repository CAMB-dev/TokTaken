import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'devices'

  async up() {
    this.schema.alterTable(this.tableName, (table) => {
      table.dropColumn('os')
      table.dropColumn('hostname')
    })
  }

  async down() {
    this.schema.alterTable(this.tableName, (table) => {
      table.string('os', 64).nullable()
      table.string('hostname', 255).nullable()
    })
  }
}
