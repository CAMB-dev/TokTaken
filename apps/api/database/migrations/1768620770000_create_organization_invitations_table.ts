import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'organization_invitations'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id').notNullable()
      table
        .integer('organization_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('organizations')
        .onDelete('CASCADE')
      table
        .integer('created_by_user_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('users')
        .onDelete('SET NULL')

      table.string('token', 96).notNullable().unique()
      table.string('role', 32).notNullable().defaultTo('member')
      table.timestamp('expires_at', { useTz: true }).nullable()
      table.timestamp('revoked_at', { useTz: true }).nullable()
      table.integer('use_count').notNullable().defaultTo(0)

      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()

      table.index(['organization_id', 'revoked_at'])
      table.index(['token'])
    })

    this.schema.raw(`
      CREATE UNIQUE INDEX organization_members_single_owner_unique
      ON organization_members (organization_id)
      WHERE role = 'owner'
    `)
  }

  async down() {
    this.schema.raw('DROP INDEX IF EXISTS organization_members_single_owner_unique')
    this.schema.dropTable(this.tableName)
  }
}
