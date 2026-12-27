import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import AuthSessionService from '#services/auth_session_service'
import PublicProfileService from '#services/public_profile_service'
import {
  publicProfileQueryValidator,
  updateProfileVisibilityValidator,
} from '#validators/public_profile'

@inject()
export default class ProfileController {
  constructor(
    private readonly authSessionService: AuthSessionService,
    private readonly publicProfileService: PublicProfileService
  ) {}

  async show({ auth, request, serialize, requestedScope }: HttpContext) {
    const scopeHeader = requestedScope ?? request.header('x-toktaken-scope') ?? null
    const profile = await this.authSessionService.buildUserProfile(
      auth.getUserOrFail(),
      scopeHeader
    )
    return serialize(profile)
  }

  async updateVisibility({ auth, request, serialize }: HttpContext) {
    const payload = await request.validateUsing(updateProfileVisibilityValidator)
    const result = await this.publicProfileService.updateVisibility(
      auth.getUserOrFail().id,
      payload.isPublic
    )
    return serialize(result)
  }

  async sharePreview({ auth, request, serialize }: HttpContext) {
    const query = await publicProfileQueryValidator.validate(request.qs())
    const preview = await this.publicProfileService.getOwnSharePreview(
      auth.getUserOrFail().id,
      query
    )
    return serialize(preview)
  }
}
