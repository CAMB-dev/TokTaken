import type { OrganizationRole, OrganizationSummary } from '@toktaken/shared'
import OrganizationMember from '#models/organization_member'

const VALID_ROLES: ReadonlySet<OrganizationRole> = new Set(['owner', 'admin', 'member', 'viewer'])

/**
 * Control-plane repository for Organization & OrganizationMember persistence.
 */
export default class OrganizationRepository {
  async listForUser(userId: number): Promise<OrganizationSummary[]> {
    const memberships = await OrganizationMember.query()
      .where('userId', userId)
      .preload('organization')
      .orderBy('createdAt', 'asc')

    return memberships
      .filter((membership) => Boolean(membership.organization))
      .map((membership) => ({
        id: membership.organization.id,
        slug: membership.organization.slug,
        name: membership.organization.name,
        role: this.normalizeRole(membership.role),
        avatarUrl: membership.organization.avatarUrl,
        createdAt: membership.organization.createdAt.toISO() ?? new Date().toISOString(),
      }))
  }

  async findMembership(organizationId: number, userId: number): Promise<OrganizationMember | null> {
    return OrganizationMember.query()
      .where('organizationId', organizationId)
      .where('userId', userId)
      .preload('organization')
      .first()
  }

  private normalizeRole(role: string): OrganizationRole {
    return VALID_ROLES.has(role as OrganizationRole) ? (role as OrganizationRole) : 'member'
  }
}
