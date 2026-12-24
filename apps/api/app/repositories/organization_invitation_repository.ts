import db from '@adonisjs/lucid/services/db'
import type { OrganizationRole } from '@toktaken/shared'
import { DateTime } from 'luxon'
import OrganizationInvitation from '#models/organization_invitation'

export interface CreateOrganizationInvitationInput {
  organizationId: number
  createdByUserId: number | null
  token: string
  role: OrganizationRole
  expiresAt: DateTime | null
}

/**
 * Control-plane repository for shareable organization invitation links.
 */
export default class OrganizationInvitationRepository {
  async findActiveByOrganization(organizationId: number): Promise<OrganizationInvitation | null> {
    const nowIso = DateTime.utc().toISO()!

    return OrganizationInvitation.query()
      .where('organizationId', organizationId)
      .whereNull('revokedAt')
      .where((query) => {
        query.whereNull('expiresAt').orWhere('expiresAt', '>', nowIso)
      })
      .orderBy('createdAt', 'desc')
      .first()
  }

  async findByToken(token: string): Promise<OrganizationInvitation | null> {
    return OrganizationInvitation.query()
      .where('token', token)
      .preload('organization')
      .preload('creator')
      .first()
  }

  async create(input: CreateOrganizationInvitationInput): Promise<OrganizationInvitation> {
    return OrganizationInvitation.create({
      organizationId: input.organizationId,
      createdByUserId: input.createdByUserId,
      token: input.token,
      role: input.role,
      expiresAt: input.expiresAt,
      revokedAt: null,
      useCount: 0,
    })
  }

  async revokeActiveForOrganization(organizationId: number): Promise<void> {
    const now = new Date()

    await OrganizationInvitation.query()
      .where('organizationId', organizationId)
      .whereNull('revokedAt')
      .update({
        revoked_at: now,
        updated_at: now,
      })
  }

  async resetForOrganization(
    input: CreateOrganizationInvitationInput
  ): Promise<OrganizationInvitation> {
    return db.transaction(async (trx) => {
      const now = new Date()

      await OrganizationInvitation.query({ client: trx })
        .where('organizationId', input.organizationId)
        .whereNull('revokedAt')
        .update({
          revoked_at: now,
          updated_at: now,
        })

      return OrganizationInvitation.create(
        {
          organizationId: input.organizationId,
          createdByUserId: input.createdByUserId,
          token: input.token,
          role: input.role,
          expiresAt: input.expiresAt,
          revokedAt: null,
          useCount: 0,
        },
        { client: trx }
      )
    })
  }

  async acceptAndAddMember(
    invitationId: number,
    organizationId: number,
    userId: number,
    role: OrganizationRole
  ): Promise<{ joined: boolean; alreadyMember: boolean }> {
    return db.transaction(async (trx) => {
      const now = new Date()

      const inserted = await trx
        .table('organization_members')
        .insert({
          organization_id: organizationId,
          user_id: userId,
          role,
          created_at: now,
          updated_at: now,
        })
        .onConflict(['organization_id', 'user_id'])
        .ignore()
        .returning('id')

      if (inserted.length === 0) {
        return { joined: false, alreadyMember: true }
      }

      await trx
        .from('organization_invitations')
        .where('id', invitationId)
        .increment('use_count', 1)
        .update({ updated_at: now })

      return { joined: true, alreadyMember: false }
    })
  }
}
