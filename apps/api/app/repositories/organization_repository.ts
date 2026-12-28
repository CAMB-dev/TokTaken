import db from '@adonisjs/lucid/services/db'
import type {
  OrganizationListItem,
  OrganizationMemberSummary,
  OrganizationRole,
  OrganizationSummary,
} from '@toktaken/shared'
import Organization from '#models/organization'
import OrganizationMember from '#models/organization_member'

const VALID_ROLES: ReadonlySet<OrganizationRole> = new Set(['owner', 'admin', 'member', 'viewer'])

const ROLE_SORT_PRIORITY: Record<OrganizationRole, number> = {
  owner: 0,
  admin: 1,
  member: 2,
  viewer: 3,
}

export interface CreateOrganizationWithOwnerInput {
  name: string
  slug: string
  createdByUserId: number
}

/**
 * Control-plane repository for Organization & OrganizationMember persistence.
 */
export default class OrganizationRepository {
  async listForUser(userId: number): Promise<OrganizationSummary[]> {
    const items = await this.listDetailedForUser(userId)

    return items.map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      role: item.role,
      avatarUrl: item.avatarUrl,
      memberCount: item.memberCount,
      createdAt: item.createdAt,
    }))
  }

  async listDetailedForUser(userId: number): Promise<OrganizationListItem[]> {
    const memberships = await OrganizationMember.query()
      .where('userId', userId)
      .preload('organization')
      .orderBy('createdAt', 'asc')

    const validMemberships = memberships.filter((membership) => Boolean(membership.organization))
    if (validMemberships.length === 0) {
      return []
    }

    const organizationIds = validMemberships.map((membership) => membership.organization.id)
    const memberCounts = await this.countMembersByOrganizationIds(organizationIds)

    return validMemberships.map((membership) =>
      this.toListItem(
        membership.organization,
        this.normalizeRole(membership.role),
        memberCounts.get(membership.organization.id) ?? 1
      )
    )
  }

  async findById(organizationId: number): Promise<Organization | null> {
    return Organization.find(organizationId)
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    return Organization.query().where('slug', slug).first()
  }

  async findMembership(organizationId: number, userId: number): Promise<OrganizationMember | null> {
    return OrganizationMember.query()
      .where('organizationId', organizationId)
      .where('userId', userId)
      .preload('organization')
      .first()
  }

  async getListItemForUser(
    organizationId: number,
    userId: number
  ): Promise<OrganizationListItem | null> {
    const membership = await this.findMembership(organizationId, userId)
    if (!membership || !membership.organization) {
      return null
    }

    const memberCount = await this.countMembers(organizationId)
    return this.toListItem(
      membership.organization,
      this.normalizeRole(membership.role),
      memberCount
    )
  }

  async countMembers(organizationId: number): Promise<number> {
    const row = await db
      .from('organization_members')
      .where('organization_id', organizationId)
      .count('* as total')
      .first()

    return Number(row?.total ?? 0)
  }

  async findOrganizationIdsContainingUsers(
    candidateOrganizationIds: readonly number[],
    userIds: readonly number[]
  ): Promise<number[]> {
    if (candidateOrganizationIds.length === 0 || userIds.length === 0) {
      return []
    }

    const rows = await db
      .from('organization_members')
      .whereIn('organization_id', [...candidateOrganizationIds])
      .whereIn('user_id', [...userIds])
      .distinct('organization_id')

    return rows.map((row) => Number(row.organization_id))
  }

  async listMembers(organizationId: number): Promise<OrganizationMemberSummary[]> {
    const memberships = await OrganizationMember.query()
      .where('organizationId', organizationId)
      .preload('user')
      .orderBy('createdAt', 'asc')

    return memberships
      .filter((membership) => Boolean(membership.user))
      .sort((a, b) => {
        const roleDiff =
          ROLE_SORT_PRIORITY[this.normalizeRole(a.role)] -
          ROLE_SORT_PRIORITY[this.normalizeRole(b.role)]
        if (roleDiff !== 0) {
          return roleDiff
        }
        const timeDiff = a.createdAt.toMillis() - b.createdAt.toMillis()
        if (timeDiff !== 0) {
          return timeDiff
        }
        return a.id - b.id
      })
      .map((membership) => this.toMemberSummary(membership))
  }

  async createWithOwner(input: CreateOrganizationWithOwnerInput): Promise<OrganizationListItem> {
    const organization = await db.transaction(async (trx) => {
      const createdOrg = await Organization.create(
        {
          name: input.name,
          slug: input.slug,
          avatarUrl: null,
          createdByUserId: input.createdByUserId,
        },
        { client: trx }
      )

      await OrganizationMember.create(
        {
          organizationId: createdOrg.id,
          userId: input.createdByUserId,
          role: 'owner',
        },
        { client: trx }
      )

      return createdOrg
    })

    return this.toListItem(organization, 'owner', 1)
  }

  async addMember(
    organizationId: number,
    userId: number,
    role: OrganizationRole
  ): Promise<{ member: OrganizationMember; created: boolean }> {
    const existing = await this.findMembership(organizationId, userId)
    if (existing) {
      return { member: existing, created: false }
    }

    const member = await OrganizationMember.create({
      organizationId,
      userId,
      role,
    })

    return { member, created: true }
  }

  async updateMemberRole(
    organizationId: number,
    userId: number,
    role: OrganizationRole
  ): Promise<OrganizationMemberSummary | null> {
    const membership = await OrganizationMember.query()
      .where('organizationId', organizationId)
      .where('userId', userId)
      .preload('user')
      .first()

    if (!membership || !membership.user) {
      return null
    }

    membership.role = role
    await membership.save()

    return this.toMemberSummary(membership)
  }

  async removeMember(organizationId: number, userId: number): Promise<void> {
    await OrganizationMember.query()
      .where('organizationId', organizationId)
      .where('userId', userId)
      .delete()
  }

  async transferOwnership(
    organizationId: number,
    fromUserId: number,
    toUserId: number
  ): Promise<void> {
    await db.transaction(async (trx) => {
      const now = new Date()

      // Demote current owner FIRST to satisfy the single-owner partial unique index.
      await OrganizationMember.query({ client: trx })
        .where('organizationId', organizationId)
        .where('userId', fromUserId)
        .update({
          role: 'admin',
          updated_at: now,
        })

      await OrganizationMember.query({ client: trx })
        .where('organizationId', organizationId)
        .where('userId', toUserId)
        .update({
          role: 'owner',
          updated_at: now,
        })
    })
  }

  normalizeRole(role: string): OrganizationRole {
    return VALID_ROLES.has(role as OrganizationRole) ? (role as OrganizationRole) : 'member'
  }

  private async countMembersByOrganizationIds(
    organizationIds: number[]
  ): Promise<Map<number, number>> {
    const rows = await db
      .from('organization_members')
      .whereIn('organization_id', organizationIds)
      .select('organization_id')
      .count('* as total')
      .groupBy('organization_id')

    const counts = new Map<number, number>()
    for (const row of rows) {
      counts.set(Number(row.organization_id), Number(row.total ?? 0))
    }

    return counts
  }

  private toListItem(
    organization: Organization,
    role: OrganizationRole,
    memberCount: number
  ): OrganizationListItem {
    return {
      id: organization.id,
      slug: organization.slug,
      name: organization.name,
      role,
      avatarUrl: organization.avatarUrl,
      memberCount,
      isOwner: role === 'owner',
      createdAt: organization.createdAt.toISO() ?? new Date().toISOString(),
    }
  }

  private toMemberSummary(membership: OrganizationMember): OrganizationMemberSummary {
    return {
      userId: membership.user.id,
      displayName: membership.user.displayName,
      email: membership.user.email,
      phoneNumber: membership.user.phoneNumber,
      avatarUrl: membership.user.avatarUrl,
      initials: membership.user.initials,
      role: this.normalizeRole(membership.role),
      joinedAt: membership.createdAt.toISO() ?? new Date().toISOString(),
    }
  }
}
