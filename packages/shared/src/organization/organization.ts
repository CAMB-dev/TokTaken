import type { OrganizationRole, OrganizationSummary } from '../scope/scope.js'

export const ORGANIZATION_INVITE_PATH_PREFIX = '/invites' as const

export function getOrganizationInvitePath(token: string): string {
  return `${ORGANIZATION_INVITE_PATH_PREFIX}/${token}`
}

export type OrganizationMemberRoleUpdate = 'admin' | 'member'

export type OrganizationInvitationStatus = 'valid' | 'expired' | 'revoked' | 'invalid'

export interface OrganizationMemberSummary {
  userId: number
  displayName: string
  email: string | null
  phoneNumber: string | null
  avatarUrl: string | null
  initials: string
  role: OrganizationRole
  joinedAt: string
}

export interface OrganizationListItem extends OrganizationSummary {
  memberCount: number
  isOwner: boolean
}

export interface OrganizationListResponse {
  organizations: OrganizationListItem[]
}

export interface OrganizationDetailResponse {
  organization: OrganizationListItem
  members: OrganizationMemberSummary[]
}

export interface CreateOrganizationRequest {
  name: string
  slug?: string
}

export interface CreateOrganizationResponse {
  organization: OrganizationListItem
}

export interface UpdateOrganizationMemberRoleRequest {
  role: OrganizationMemberRoleUpdate
}

export interface UpdateOrganizationMemberRoleResponse {
  member: OrganizationMemberSummary
}

export interface TransferOrganizationOwnershipRequest {
  targetUserId: number
}

export interface TransferOrganizationOwnershipResponse {
  organization: OrganizationListItem
  previousOwnerUserId: number
  newOwnerUserId: number
}

export interface LeaveOrganizationResponse {
  organizationId: number
  left: boolean
}

export interface RemoveOrganizationMemberResponse {
  organizationId: number
  removedUserId: number
}

export interface OrganizationInviteLinkResponse {
  organizationId: number
  token: string
  invitePath: string
  inviteUrl: string
  role: OrganizationRole
  expiresAt: string | null
  useCount: number
  createdAt: string
}

export interface OrganizationInvitationPreviewResponse {
  status: OrganizationInvitationStatus
  organization: {
    id: number
    slug: string
    name: string
    avatarUrl: string | null
    memberCount: number
  } | null
  inviter: {
    displayName: string
    avatarUrl: string | null
  } | null
  role: OrganizationRole | null
  expiresAt: string | null
  alreadyMember: boolean
}

export interface AcceptOrganizationInvitationResponse {
  organization: OrganizationListItem
  joined: boolean
  alreadyMember: boolean
}
