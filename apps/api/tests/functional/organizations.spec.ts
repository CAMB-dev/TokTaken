import { randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import type {
  AcceptOrganizationInvitationResponse,
  CreateOrganizationRequest,
  CreateOrganizationResponse,
  LeaveOrganizationResponse,
  OrganizationDetailResponse,
  OrganizationInvitationPreviewResponse,
  OrganizationInviteLinkResponse,
  OrganizationListResponse,
  RemoveOrganizationMemberResponse,
  TransferOrganizationOwnershipRequest,
  TransferOrganizationOwnershipResponse,
  UpdateOrganizationMemberRoleRequest,
  UpdateOrganizationMemberRoleResponse,
} from '@toktaken/shared'
import { DateTime } from 'luxon'
import Organization from '#models/organization'
import OrganizationInvitation from '#models/organization_invitation'
import User from '#models/user'

interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}

function unwrapData<T>(body: unknown): T {
  return (body as { data: T }).data
}

function getErrorCode(body: unknown): string {
  return (body as ApiErrorBody).error.code
}

test.group('Organizations & Invitations API (PostgreSQL functional)', (group) => {
  const suffix = randomUUID().slice(0, 8)
  const createdUserIds: number[] = []
  const createdOrgIds: number[] = []

  let ownerUser: User
  let memberA: User
  let memberB: User
  let memberC: User
  let outsiderUser: User

  async function createTestUser(label: string): Promise<User> {
    const user = await User.create({
      displayName: `Org Test ${label} ${suffix}`,
      email: `org-${label.toLowerCase()}-${suffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: `https://example.test/avatar/${label.toLowerCase()}.png`,
      personalSlug: `org-${label.toLowerCase()}-${suffix}`,
    })
    createdUserIds.push(user.id)
    return user
  }

  group.setup(async () => {
    ownerUser = await createTestUser('Owner')
    memberA = await createTestUser('MemberA')
    memberB = await createTestUser('MemberB')
    memberC = await createTestUser('MemberC')
    outsiderUser = await createTestUser('Outsider')
  })

  group.teardown(async () => {
    if (createdOrgIds.length > 0) {
      await db.from('organizations').whereIn('id', createdOrgIds).delete()
    }
    if (createdUserIds.length > 0) {
      await db.from('users').whereIn('id', createdUserIds).delete()
    }
  })

  test('creates organizations with ASCII, CJK fallback, and explicit slugs, rejects duplicates, and enforces membership', async ({
    client,
    assert,
  }) => {
    // Unauthenticated access is rejected
    const unauthRes = await client.get('/api/v1/organizations')
    unauthRes.assertStatus(401)

    // 1. ASCII name with auto-generated slug
    const asciiPayload: CreateOrganizationRequest = {
      name: `Acme Engineering ${suffix}`,
    }
    const asciiRes = await client
      .post('/api/v1/organizations')
      .loginAs(ownerUser)
      .json(asciiPayload)

    asciiRes.assertStatus(201)
    const asciiOrg = unwrapData<CreateOrganizationResponse>(asciiRes.body()).organization
    createdOrgIds.push(asciiOrg.id)
    assert.equal(asciiOrg.name, `Acme Engineering ${suffix}`)
    assert.equal(asciiOrg.slug, `acme-engineering-${suffix}`)
    assert.equal(asciiOrg.role, 'owner')
    assert.isTrue(asciiOrg.isOwner)
    assert.equal(asciiOrg.memberCount, 1)

    // 2. Pure CJK name falls back to valid ASCII slug
    const cjkPayload: CreateOrganizationRequest = {
      name: '我的团队',
    }
    const cjkRes = await client.post('/api/v1/organizations').loginAs(ownerUser).json(cjkPayload)
    cjkRes.assertStatus(201)
    const cjkOrg = unwrapData<CreateOrganizationResponse>(cjkRes.body()).organization
    createdOrgIds.push(cjkOrg.id)
    assert.equal(cjkOrg.name, '我的团队')
    assert.match(cjkOrg.slug, /^org-[a-z0-9]+$/)
    assert.equal(cjkOrg.role, 'owner')
    assert.isTrue(cjkOrg.isOwner)
    assert.equal(cjkOrg.memberCount, 1)

    // 3. Explicit slug + duplicate slug conflict (409)
    const explicitSlug = `explicit-team-${suffix}`
    const explicitPayload: CreateOrganizationRequest = {
      name: 'Explicit Team',
      slug: explicitSlug,
    }
    const explicitRes = await client
      .post('/api/v1/organizations')
      .loginAs(ownerUser)
      .json(explicitPayload)
    explicitRes.assertStatus(201)
    const explicitOrg = unwrapData<CreateOrganizationResponse>(explicitRes.body()).organization
    createdOrgIds.push(explicitOrg.id)
    assert.equal(explicitOrg.slug, explicitSlug)

    const duplicateRes = await client
      .post('/api/v1/organizations')
      .loginAs(ownerUser)
      .json({
        name: 'Another Team',
        slug: explicitSlug,
      } satisfies CreateOrganizationRequest)
    duplicateRes.assertStatus(409)
    assert.equal(getErrorCode(duplicateRes.body()), 'E_ORGANIZATION_SLUG_TAKEN')

    // 4. List organizations for owner includes all 3 with memberCount and isOwner
    const listRes = await client.get('/api/v1/organizations').loginAs(ownerUser)
    listRes.assertStatus(200)
    const listedIds = unwrapData<OrganizationListResponse>(listRes.body()).organizations.map(
      (org) => org.id
    )
    assert.includeMembers(listedIds, [asciiOrg.id, cjkOrg.id, explicitOrg.id])

    // 5. Outsider cannot view org detail (404)
    const outsiderRes = await client
      .get(`/api/v1/organizations/${asciiOrg.id}`)
      .loginAs(outsiderUser)
    outsiderRes.assertStatus(404)
    assert.equal(getErrorCode(outsiderRes.body()), 'E_ORGANIZATION_NOT_FOUND')
  })

  test('manages shareable invite links, public preview, idempotent acceptance, revocation, and expiration', async ({
    client,
    assert,
  }) => {
    const createRes = await client
      .post('/api/v1/organizations')
      .loginAs(ownerUser)
      .json({
        name: `Invite Lab ${suffix}`,
        slug: `invite-lab-${suffix}`,
      } satisfies CreateOrganizationRequest)
    createRes.assertStatus(201)
    const orgId = unwrapData<CreateOrganizationResponse>(createRes.body()).organization.id
    createdOrgIds.push(orgId)

    // Owner fetches invite link -> auto-creates active link
    const firstLinkRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(ownerUser)
    firstLinkRes.assertStatus(200)
    const firstLink = unwrapData<OrganizationInviteLinkResponse>(firstLinkRes.body())
    assert.equal(firstLink.organizationId, orgId)
    assert.equal(firstLink.role, 'member')
    assert.equal(firstLink.useCount, 0)
    assert.equal(firstLink.invitePath, `/invites/${firstLink.token}`)
    assert.isTrue(firstLink.inviteUrl.endsWith(firstLink.invitePath))
    assert.isNotNull(firstLink.expiresAt)

    // Calling GET again returns the exact same active token
    const secondLinkRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(ownerUser)
    secondLinkRes.assertStatus(200)
    assert.equal(
      unwrapData<OrganizationInviteLinkResponse>(secondLinkRes.body()).token,
      firstLink.token
    )

    // Public unauthenticated preview works
    const anonPreviewRes = await client.get(`/api/v1/invitations/${firstLink.token}`)
    anonPreviewRes.assertStatus(200)
    const anonPreview = unwrapData<OrganizationInvitationPreviewResponse>(anonPreviewRes.body())
    assert.equal(anonPreview.status, 'valid')
    assert.isNotNull(anonPreview.organization)
    assert.equal(anonPreview.organization!.id, orgId)
    assert.equal(anonPreview.organization!.memberCount, 1)
    assert.isNotNull(anonPreview.inviter)
    assert.equal(anonPreview.inviter!.displayName, ownerUser.displayName)
    assert.equal(anonPreview.role, 'member')
    assert.isFalse(anonPreview.alreadyMember)

    // Public preview for invalid token returns status 'invalid'
    const invalidPreviewRes = await client.get('/api/v1/invitations/nonexistent-invite-token')
    invalidPreviewRes.assertStatus(200)
    assert.deepEqual(unwrapData<OrganizationInvitationPreviewResponse>(invalidPreviewRes.body()), {
      status: 'invalid',
      organization: null,
      inviter: null,
      role: null,
      expiresAt: null,
      alreadyMember: false,
    })

    // Logged-in non-member preview has alreadyMember: false
    const nonMemberPreviewRes = await client
      .get(`/api/v1/invitations/${firstLink.token}`)
      .loginAs(memberA)
    nonMemberPreviewRes.assertStatus(200)
    assert.isFalse(
      unwrapData<OrganizationInvitationPreviewResponse>(nonMemberPreviewRes.body()).alreadyMember
    )

    // Logged-in owner preview has alreadyMember: true
    const ownerPreviewRes = await client
      .get(`/api/v1/invitations/${firstLink.token}`)
      .loginAs(ownerUser)
    ownerPreviewRes.assertStatus(200)
    assert.isTrue(
      unwrapData<OrganizationInvitationPreviewResponse>(ownerPreviewRes.body()).alreadyMember
    )

    // Unauthenticated accept is rejected (401)
    const unauthAcceptRes = await client.post(`/api/v1/invitations/${firstLink.token}/accept`)
    unauthAcceptRes.assertStatus(401)

    // Non-member accepts -> joins as member, useCount increments to 1
    const acceptRes = await client
      .post(`/api/v1/invitations/${firstLink.token}/accept`)
      .loginAs(memberA)
    acceptRes.assertStatus(200)
    const acceptBody = unwrapData<AcceptOrganizationInvitationResponse>(acceptRes.body())
    assert.isTrue(acceptBody.joined)
    assert.isFalse(acceptBody.alreadyMember)
    assert.equal(acceptBody.organization.id, orgId)
    assert.equal(acceptBody.organization.role, 'member')
    assert.isFalse(acceptBody.organization.isOwner)
    assert.equal(acceptBody.organization.memberCount, 2)

    // Second accept by same user is idempotent & does NOT increment useCount
    const repeatAcceptRes = await client
      .post(`/api/v1/invitations/${firstLink.token}/accept`)
      .loginAs(memberA)
    repeatAcceptRes.assertStatus(200)
    const repeatAcceptBody = unwrapData<AcceptOrganizationInvitationResponse>(
      repeatAcceptRes.body()
    )
    assert.isFalse(repeatAcceptBody.joined)
    assert.isTrue(repeatAcceptBody.alreadyMember)
    assert.equal(repeatAcceptBody.organization.role, 'member')

    const afterAcceptLinkRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(ownerUser)
    afterAcceptLinkRes.assertStatus(200)
    assert.equal(unwrapData<OrganizationInviteLinkResponse>(afterAcceptLinkRes.body()).useCount, 1)

    // Regular member CANNOT view or reset invite link (403)
    const memberGetLinkRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(memberA)
    memberGetLinkRes.assertStatus(403)
    assert.equal(getErrorCode(memberGetLinkRes.body()), 'E_ORGANIZATION_ROLE_FORBIDDEN')

    const memberResetLinkRes = await client
      .post(`/api/v1/organizations/${orgId}/invite-link/reset`)
      .loginAs(memberA)
    memberResetLinkRes.assertStatus(403)
    assert.equal(getErrorCode(memberResetLinkRes.body()), 'E_ORGANIZATION_ROLE_FORBIDDEN')

    // Owner resets invite link -> old token is revoked, new token is active
    const resetRes = await client
      .post(`/api/v1/organizations/${orgId}/invite-link/reset`)
      .loginAs(ownerUser)
    resetRes.assertStatus(201)
    const newLink = unwrapData<OrganizationInviteLinkResponse>(resetRes.body())
    assert.notEqual(newLink.token, firstLink.token)
    assert.equal(newLink.useCount, 0)

    const revokedPreviewRes = await client.get(`/api/v1/invitations/${firstLink.token}`)
    revokedPreviewRes.assertStatus(200)
    assert.equal(
      unwrapData<OrganizationInvitationPreviewResponse>(revokedPreviewRes.body()).status,
      'revoked'
    )

    const acceptRevokedRes = await client
      .post(`/api/v1/invitations/${firstLink.token}/accept`)
      .loginAs(memberB)
    acceptRevokedRes.assertStatus(410)
    assert.equal(getErrorCode(acceptRevokedRes.body()), 'E_ORGANIZATION_INVITATION_REVOKED')

    const acceptInvalidRes = await client
      .post('/api/v1/invitations/does-not-exist-token/accept')
      .loginAs(memberB)
    acceptInvalidRes.assertStatus(404)
    assert.equal(getErrorCode(acceptInvalidRes.body()), 'E_ORGANIZATION_INVITATION_NOT_FOUND')

    // Expired invitation returns status 'expired' on preview and 410 on accept
    const expiredToken = `expired-token-${suffix}`
    await OrganizationInvitation.create({
      organizationId: orgId,
      createdByUserId: ownerUser.id,
      token: expiredToken,
      role: 'member',
      expiresAt: DateTime.utc().minus({ minutes: 5 }),
      revokedAt: null,
      useCount: 0,
    })

    const expiredPreviewRes = await client.get(`/api/v1/invitations/${expiredToken}`)
    expiredPreviewRes.assertStatus(200)
    assert.equal(
      unwrapData<OrganizationInvitationPreviewResponse>(expiredPreviewRes.body()).status,
      'expired'
    )

    const acceptExpiredRes = await client
      .post(`/api/v1/invitations/${expiredToken}/accept`)
      .loginAs(memberB)
    acceptExpiredRes.assertStatus(410)
    assert.equal(getErrorCode(acceptExpiredRes.body()), 'E_ORGANIZATION_INVITATION_EXPIRED')
  })

  test('enforces member role RBAC, removal hierarchy, ownership transfer, and leave rules', async ({
    client,
    assert,
  }) => {
    const createRes = await client
      .post('/api/v1/organizations')
      .loginAs(ownerUser)
      .json({
        name: `RBAC Guild ${suffix}`,
        slug: `rbac-guild-${suffix}`,
      } satisfies CreateOrganizationRequest)
    createRes.assertStatus(201)
    const orgId = unwrapData<CreateOrganizationResponse>(createRes.body()).organization.id
    createdOrgIds.push(orgId)

    // Invite and join memberA, memberB, memberC
    const inviteRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(ownerUser)
    const token = unwrapData<OrganizationInviteLinkResponse>(inviteRes.body()).token

    for (const user of [memberA, memberB, memberC]) {
      const joinRes = await client.post(`/api/v1/invitations/${token}/accept`).loginAs(user)
      joinRes.assertStatus(200)
    }

    // 1. Owner promotes memberA -> admin
    const promoteARes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberA.id}`)
      .loginAs(ownerUser)
      .json({ role: 'admin' } satisfies UpdateOrganizationMemberRoleRequest)
    promoteARes.assertStatus(200)
    const promotedA = unwrapData<UpdateOrganizationMemberRoleResponse>(promoteARes.body()).member
    assert.equal(promotedA.userId, memberA.id)
    assert.equal(promotedA.role, 'admin')

    // Admin (memberA) CAN manage invite links
    const adminInviteRes = await client
      .get(`/api/v1/organizations/${orgId}/invite-link`)
      .loginAs(memberA)
    adminInviteRes.assertStatus(200)
    assert.equal(unwrapData<OrganizationInviteLinkResponse>(adminInviteRes.body()).token, token)

    // 2. Admin (memberA) promotes memberB -> admin
    const adminPromoteBRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(memberA)
      .json({ role: 'admin' } satisfies UpdateOrganizationMemberRoleRequest)
    adminPromoteBRes.assertStatus(200)
    assert.equal(
      unwrapData<UpdateOrganizationMemberRoleResponse>(adminPromoteBRes.body()).member.role,
      'admin'
    )

    // 3. Admin (memberA) CANNOT demote peer admin (memberB) -> 403
    const adminDemotePeerRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(memberA)
      .json({ role: 'member' } satisfies UpdateOrganizationMemberRoleRequest)
    adminDemotePeerRes.assertStatus(403)
    assert.equal(getErrorCode(adminDemotePeerRes.body()), 'E_ORGANIZATION_ROLE_FORBIDDEN')

    // Admin CANNOT modify owner or self -> 403
    const adminModOwnerRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${ownerUser.id}`)
      .loginAs(memberA)
      .json({ role: 'member' } satisfies UpdateOrganizationMemberRoleRequest)
    adminModOwnerRes.assertStatus(403)

    const adminModSelfRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberA.id}`)
      .loginAs(memberA)
      .json({ role: 'member' } satisfies UpdateOrganizationMemberRoleRequest)
    adminModSelfRes.assertStatus(403)

    // Regular member (memberC) CANNOT promote/demote -> 403
    const memberPromoteRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(memberC)
      .json({ role: 'member' } satisfies UpdateOrganizationMemberRoleRequest)
    memberPromoteRes.assertStatus(403)

    // 4. Owner demotes memberB back to member
    const ownerDemoteBRes = await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(ownerUser)
      .json({ role: 'member' } satisfies UpdateOrganizationMemberRoleRequest)
    ownerDemoteBRes.assertStatus(200)
    assert.equal(
      unwrapData<UpdateOrganizationMemberRoleResponse>(ownerDemoteBRes.body()).member.role,
      'member'
    )

    // Org detail returns members sorted by role priority: owner -> admin -> member
    const detailRes = await client.get(`/api/v1/organizations/${orgId}`).loginAs(ownerUser)
    detailRes.assertStatus(200)
    const rolesOrder = unwrapData<OrganizationDetailResponse>(detailRes.body()).members.map(
      (m) => m.role
    )
    assert.deepEqual(rolesOrder, ['owner', 'admin', 'member', 'member'])

    // 5. Member removal rules
    // Promote memberB temporarily to admin to verify admin cannot remove peer admin
    await client
      .patch(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(ownerUser)
      .json({ role: 'admin' } satisfies UpdateOrganizationMemberRoleRequest)

    const adminRemovePeerRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(memberA)
    adminRemovePeerRes.assertStatus(403)

    const adminRemoveOwnerRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${ownerUser.id}`)
      .loginAs(memberA)
    adminRemoveOwnerRes.assertStatus(403)

    const adminRemoveSelfRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${memberA.id}`)
      .loginAs(memberA)
    adminRemoveSelfRes.assertStatus(403)

    const memberRemoveRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${memberA.id}`)
      .loginAs(memberC)
    memberRemoveRes.assertStatus(403)

    // Admin removes regular member (memberC) -> 200
    const adminRemoveMemberRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${memberC.id}`)
      .loginAs(memberA)
    adminRemoveMemberRes.assertStatus(200)
    assert.deepEqual(unwrapData<RemoveOrganizationMemberResponse>(adminRemoveMemberRes.body()), {
      organizationId: orgId,
      removedUserId: memberC.id,
    })

    // Owner removes admin (memberB) -> 200
    const ownerRemoveAdminRes = await client
      .delete(`/api/v1/organizations/${orgId}/members/${memberB.id}`)
      .loginAs(ownerUser)
    ownerRemoveAdminRes.assertStatus(200)
    assert.deepEqual(unwrapData<RemoveOrganizationMemberResponse>(ownerRemoveAdminRes.body()), {
      organizationId: orgId,
      removedUserId: memberB.id,
    })

    // Re-add memberB via invite so we have ownerUser, memberA (admin), memberB (member)
    const rejoinBRes = await client.post(`/api/v1/invitations/${token}/accept`).loginAs(memberB)
    rejoinBRes.assertStatus(200)

    // 6. Owner cannot leave without transferring ownership -> 409
    const ownerLeaveBlockedRes = await client
      .post(`/api/v1/organizations/${orgId}/leave`)
      .loginAs(ownerUser)
    ownerLeaveBlockedRes.assertStatus(409)
    assert.equal(getErrorCode(ownerLeaveBlockedRes.body()), 'E_ORGANIZATION_OWNER_CANNOT_LEAVE')

    // 7. Transfer ownership validation
    // Non-owner cannot transfer -> 403
    const nonOwnerTransferRes = await client
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .loginAs(memberA)
      .json({ targetUserId: memberB.id } satisfies TransferOrganizationOwnershipRequest)
    nonOwnerTransferRes.assertStatus(403)

    // Owner cannot transfer to self -> 400
    const selfTransferRes = await client
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .loginAs(ownerUser)
      .json({ targetUserId: ownerUser.id } satisfies TransferOrganizationOwnershipRequest)
    selfTransferRes.assertStatus(400)
    assert.equal(getErrorCode(selfTransferRes.body()), 'E_ORGANIZATION_INVALID_TRANSFER')

    // Owner cannot transfer to non-member -> 404
    const outsiderTransferRes = await client
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .loginAs(ownerUser)
      .json({ targetUserId: outsiderUser.id } satisfies TransferOrganizationOwnershipRequest)
    outsiderTransferRes.assertStatus(404)
    assert.equal(getErrorCode(outsiderTransferRes.body()), 'E_ORGANIZATION_MEMBER_NOT_FOUND')

    // Owner transfers ownership to memberA -> 200
    const transferRes = await client
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .loginAs(ownerUser)
      .json({ targetUserId: memberA.id } satisfies TransferOrganizationOwnershipRequest)
    transferRes.assertStatus(200)
    const transferBody = unwrapData<TransferOrganizationOwnershipResponse>(transferRes.body())
    assert.equal(transferBody.previousOwnerUserId, ownerUser.id)
    assert.equal(transferBody.newOwnerUserId, memberA.id)
    assert.equal(transferBody.organization.role, 'admin')
    assert.isFalse(transferBody.organization.isOwner)

    // Confirm memberA is now owner and ownerUser is admin
    const postTransferDetailRes = await client
      .get(`/api/v1/organizations/${orgId}`)
      .loginAs(memberA)
    postTransferDetailRes.assertStatus(200)
    const postTransferDetail = unwrapData<OrganizationDetailResponse>(postTransferDetailRes.body())
    assert.equal(postTransferDetail.organization.role, 'owner')
    assert.isTrue(postTransferDetail.organization.isOwner)

    // 8. Former owner (now admin) CAN leave -> 200
    const formerOwnerLeaveRes = await client
      .post(`/api/v1/organizations/${orgId}/leave`)
      .loginAs(ownerUser)
    formerOwnerLeaveRes.assertStatus(200)
    assert.deepEqual(unwrapData<LeaveOrganizationResponse>(formerOwnerLeaveRes.body()), {
      organizationId: orgId,
      left: true,
    })

    // Regular member (memberB) CAN leave -> 200
    const memberLeaveRes = await client
      .post(`/api/v1/organizations/${orgId}/leave`)
      .loginAs(memberB)
    memberLeaveRes.assertStatus(200)
    assert.deepEqual(unwrapData<LeaveOrganizationResponse>(memberLeaveRes.body()), {
      organizationId: orgId,
      left: true,
    })

    // Former owner no longer has access to the org -> 404
    const formerOwnerDetailRes = await client
      .get(`/api/v1/organizations/${orgId}`)
      .loginAs(ownerUser)
    formerOwnerDetailRes.assertStatus(404)

    // Organization still exists with 1 member (new owner memberA)
    const orgRecord = await Organization.find(orgId)
    assert.isNotNull(orgRecord)
    const finalDetailRes = await client.get(`/api/v1/organizations/${orgId}`).loginAs(memberA)
    finalDetailRes.assertStatus(200)
    assert.equal(
      unwrapData<OrganizationDetailResponse>(finalDetailRes.body()).organization.memberCount,
      1
    )
  })
})
