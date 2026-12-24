import { randomBytes } from 'node:crypto'
import { inject } from '@adonisjs/core'
import {
  getOrganizationInvitePath,
  type AcceptOrganizationInvitationResponse,
  type OrganizationInvitationPreviewResponse,
  type OrganizationInvitationStatus,
  type OrganizationInviteLinkResponse,
} from '@toktaken/shared'
import { DateTime } from 'luxon'
import {
  OrganizationInvitationInvalidException,
  OrganizationNotFoundException,
  OrganizationRoleForbiddenException,
} from '#exceptions/organization_exception'
import type OrganizationInvitation from '#models/organization_invitation'
import OrganizationInvitationRepository from '#repositories/organization_invitation_repository'
import OrganizationRepository from '#repositories/organization_repository'
import env from '#start/env'

const INVITE_EXPIRY_DAYS = 7
const INVITE_MANAGER_ROLES: ReadonlySet<string> = new Set(['owner', 'admin'])

@inject()
export default class OrganizationInvitationService {
  constructor(
    private readonly organizationRepository: OrganizationRepository,
    private readonly invitationRepository: OrganizationInvitationRepository
  ) {}

  async getOrCreateInviteLink(
    actorUserId: number,
    organizationId: number
  ): Promise<OrganizationInviteLinkResponse> {
    await this.assertCanManageInvites(actorUserId, organizationId)

    const existing = await this.invitationRepository.findActiveByOrganization(organizationId)
    if (existing) {
      return this.toInviteLinkResponse(existing)
    }

    const created = await this.invitationRepository.create({
      organizationId,
      createdByUserId: actorUserId,
      token: generateInviteToken(),
      role: 'member',
      expiresAt: DateTime.utc().plus({ days: INVITE_EXPIRY_DAYS }),
    })

    return this.toInviteLinkResponse(created)
  }

  async resetInviteLink(
    actorUserId: number,
    organizationId: number
  ): Promise<OrganizationInviteLinkResponse> {
    await this.assertCanManageInvites(actorUserId, organizationId)

    const created = await this.invitationRepository.resetForOrganization({
      organizationId,
      createdByUserId: actorUserId,
      token: generateInviteToken(),
      role: 'member',
      expiresAt: DateTime.utc().plus({ days: INVITE_EXPIRY_DAYS }),
    })

    return this.toInviteLinkResponse(created)
  }

  async previewInvitation(
    token: string,
    viewerUserId: number | null
  ): Promise<OrganizationInvitationPreviewResponse> {
    const invitation = await this.invitationRepository.findByToken(token)
    if (!invitation || !invitation.organization) {
      return {
        status: 'invalid',
        organization: null,
        inviter: null,
        role: null,
        expiresAt: null,
        alreadyMember: false,
      }
    }

    const status = this.resolveStatus(invitation)
    const [memberCount, existingMembership] = await Promise.all([
      this.organizationRepository.countMembers(invitation.organizationId),
      viewerUserId !== null
        ? this.organizationRepository.findMembership(invitation.organizationId, viewerUserId)
        : Promise.resolve(null),
    ])

    return {
      status,
      organization: {
        id: invitation.organization.id,
        slug: invitation.organization.slug,
        name: invitation.organization.name,
        avatarUrl: invitation.organization.avatarUrl,
        memberCount,
      },
      inviter: invitation.creator
        ? {
            displayName: invitation.creator.displayName,
            avatarUrl: invitation.creator.avatarUrl,
          }
        : null,
      role: this.organizationRepository.normalizeRole(invitation.role),
      expiresAt: invitation.expiresAt?.toISO() ?? null,
      alreadyMember: Boolean(existingMembership),
    }
  }

  async acceptInvitation(
    token: string,
    userId: number
  ): Promise<AcceptOrganizationInvitationResponse> {
    const invitation = await this.invitationRepository.findByToken(token)
    if (!invitation || !invitation.organization) {
      throw new OrganizationInvitationInvalidException('not_found')
    }

    const status = this.resolveStatus(invitation)
    if (status === 'revoked') {
      throw new OrganizationInvitationInvalidException('revoked')
    }
    if (status === 'expired') {
      throw new OrganizationInvitationInvalidException('expired')
    }

    const role = this.organizationRepository.normalizeRole(invitation.role)
    const { joined, alreadyMember } = await this.invitationRepository.acceptAndAddMember(
      invitation.id,
      invitation.organizationId,
      userId,
      role
    )

    const organization = await this.organizationRepository.getListItemForUser(
      invitation.organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(invitation.organizationId)
    }

    return {
      organization,
      joined,
      alreadyMember,
    }
  }

  private async assertCanManageInvites(actorUserId: number, organizationId: number): Promise<void> {
    const membership = await this.organizationRepository.findMembership(organizationId, actorUserId)
    if (!membership) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const role = this.organizationRepository.normalizeRole(membership.role)
    if (!INVITE_MANAGER_ROLES.has(role)) {
      throw new OrganizationRoleForbiddenException(
        'Only organization owners and admins can manage invite links.'
      )
    }
  }

  private resolveStatus(invitation: OrganizationInvitation): OrganizationInvitationStatus {
    if (invitation.revokedAt !== null) {
      return 'revoked'
    }
    if (
      invitation.expiresAt !== null &&
      invitation.expiresAt.toMillis() <= DateTime.utc().toMillis()
    ) {
      return 'expired'
    }
    return 'valid'
  }

  private toInviteLinkResponse(invitation: OrganizationInvitation): OrganizationInviteLinkResponse {
    const invitePath = getOrganizationInvitePath(invitation.token)
    const webAppBaseUrl = (env.get('WEB_APP_URL') || 'http://localhost:3000').replace(/\/+$/, '')

    return {
      organizationId: invitation.organizationId,
      token: invitation.token,
      invitePath,
      inviteUrl: `${webAppBaseUrl}${invitePath}`,
      role: this.organizationRepository.normalizeRole(invitation.role),
      expiresAt: invitation.expiresAt?.toISO() ?? null,
      useCount: invitation.useCount,
      createdAt: invitation.createdAt.toISO() ?? new Date().toISOString(),
    }
  }
}

function generateInviteToken(): string {
  return randomBytes(24).toString('base64url')
}
