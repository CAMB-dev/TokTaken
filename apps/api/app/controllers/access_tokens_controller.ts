import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import AuthService from '#services/auth_service'
import UserTransformer from '#transformers/user_transformer'
import { loginValidator } from '#validators/user'

@inject()
export default class AccessTokensController {
  constructor(private readonly authService: AuthService) {}

  async store({ request, serialize }: HttpContext) {
    const payload = await request.validateUsing(loginValidator)
    const { user, token } = await this.authService.login(payload)

    return serialize({
      user: UserTransformer.transform(user),
      token,
    })
  }

  async destroy({ auth }: HttpContext) {
    const user = auth.getUserOrFail()
    await this.authService.logout(user)

    return {
      message: 'Logged out successfully',
    }
  }
}
