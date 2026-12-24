import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OrganizationInvitationService from '#services/organization_invitation_service'
import OrganizationService from '#services/organization_service'
import {
  createOrganizationValidator,
  organizationIdParamValidator,
  organizationMemberParamsValidator,
  transferOrganizationOwnershipValidator,
  updateOrganizationMemberRoleValidator,
} from '#validators/organization'

@inject()
export default class OrganizationsController {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly organizationInvitationService: OrganizationInvitationService
  ) {}

  async index({ auth, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const result = await this.organizationService.listOrganizations(user.id)
    return serialize(result)
  }

  async store({ auth, request, response, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const payload = await request.validateUsing(createOrganizationValidator)

    const result = await this.organizationService.createOrganization(user.id, payload)
    response.status(201)
    return serialize(result)
  }

  async show({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.organizationService.getOrganizationDetail(user.id, id)
    return serialize(result)
  }

  async inviteLink({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.organizationInvitationService.getOrCreateInviteLink(user.id, id)
    return serialize(result)
  }

  async resetInviteLink({ auth, params, request, response, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.organizationInvitationService.resetInviteLink(user.id, id)
    response.status(201)
    return serialize(result)
  }

  async updateMemberRole({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id, userId } = await request.validateUsing(organizationMemberParamsValidator, {
      data: { id: params.id, userId: params.userId },
    })
    const payload = await request.validateUsing(updateOrganizationMemberRoleValidator)

    const result = await this.organizationService.updateMemberRole(
      user.id,
      id,
      userId,
      payload.role
    )
    return serialize(result)
  }

  async removeMember({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id, userId } = await request.validateUsing(organizationMemberParamsValidator, {
      data: { id: params.id, userId: params.userId },
    })

    const result = await this.organizationService.removeMember(user.id, id, userId)
    return serialize(result)
  }

  async transferOwnership({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })
    const payload = await request.validateUsing(transferOrganizationOwnershipValidator)

    const result = await this.organizationService.transferOwnership(
      user.id,
      id,
      payload.targetUserId
    )
    return serialize(result)
  }

  async leave({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { id } = await request.validateUsing(organizationIdParamValidator, {
      data: { id: params.id },
    })

    const result = await this.organizationService.leaveOrganization(user.id, id)
    return serialize(result)
  }
}
