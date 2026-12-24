import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Silent auth middleware checks whether the user is authenticated on the `web`
 * session guard (and falls back to the `api` PAT guard when an Authorization
 * header is present) without throwing 401 on anonymous requests.
 */
export default class SilentAuthMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const webAuthenticated = await ctx.auth.use('web').check()

    if (!webAuthenticated && ctx.request.header('authorization')) {
      await ctx.auth.use('api').check()
    }

    return next()
  }
}
