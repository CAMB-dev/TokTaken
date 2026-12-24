import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OrganizationInvitationService from '#services/organization_invitation_service'
import { invitationTokenParamValidator } from '#validators/organization'

@inject()
export default class InvitationsController {
  constructor(private readonly organizationInvitationService: OrganizationInvitationService) {}

  async show({ auth, params, request, serialize }: HttpContext) {
    const { token } = await request.validateUsing(invitationTokenParamValidator, {
      data: { token: params.token },
    })

    const viewerUserId = (await auth.use('web').check()) ? (auth.use('web').user?.id ?? null) : null

    const result = await this.organizationInvitationService.previewInvitation(token, viewerUserId)
    return serialize(result)
  }

  async accept({ auth, params, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    const { token } = await request.validateUsing(invitationTokenParamValidator, {
      data: { token: params.token },
    })

    const result = await this.organizationInvitationService.acceptInvitation(token, user.id)
    return serialize(result)
  }
}
