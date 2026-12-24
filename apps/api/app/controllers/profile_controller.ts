import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import AuthSessionService from '#services/auth_session_service'

@inject()
export default class ProfileController {
  constructor(private readonly authSessionService: AuthSessionService) {}

  async show({ auth, request, serialize, requestedScope }: HttpContext) {
    const scopeHeader = requestedScope ?? request.header('x-toktaken-scope') ?? null
    const profile = await this.authSessionService.buildUserProfile(
      auth.getUserOrFail(),
      scopeHeader
    )
    return serialize(profile)
  }
}
