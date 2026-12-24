import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import type { OAuthTransactionState } from '#dtos/oauth_dto'
import DomainException from '#exceptions/domain_exception'
import OAuthService from '#services/oauth_service'
import { oauthCallbackValidator, oauthRedirectValidator } from '#validators/oauth'

const OAUTH_TRANSACTION_SESSION_KEY = 'oauth_transaction'

@inject()
export default class OAuthController {
  constructor(private readonly oauthService: OAuthService) {}

  async redirect({ params, request, response, session }: HttpContext) {
    const rawProvider = typeof params.provider === 'string' ? params.provider : 'unknown'

    try {
      const payload = await request.validateUsing(oauthRedirectValidator, {
        data: {
          provider: params.provider,
          next: request.qs().next,
        },
      })

      const { authorizationUrl, transaction } = this.oauthService.createAuthorizationRequest(
        payload.provider,
        payload.next
      )

      session.put(OAUTH_TRANSACTION_SESSION_KEY, transaction)

      return response.redirect().withQs(false).toPath(authorizationUrl)
    } catch (error) {
      const errorCode =
        error instanceof DomainException && error.code ? error.code : 'E_OAUTH_REDIRECT_FAILED'
      const failureUrl = new URL(`${this.oauthService.webAppUrl}/login`)
      failureUrl.searchParams.set('error', errorCode)
      failureUrl.searchParams.set('provider', rawProvider)

      return response.redirect().withQs(false).toPath(failureUrl.toString())
    }
  }

  async callback({ auth, params, request, response, session }: HttpContext) {
    const rawProvider = typeof params.provider === 'string' ? params.provider : 'unknown'
    const transaction = session.pull(OAUTH_TRANSACTION_SESSION_KEY) as
      OAuthTransactionState | undefined

    try {
      const payload = await request.validateUsing(oauthCallbackValidator, {
        data: {
          provider: params.provider,
          code: request.qs().code,
          state: request.qs().state,
          error: request.qs().error,
          error_description: request.qs().error_description,
        },
      })

      const currentUserId = (await auth.use('web').check())
        ? (auth.use('web').user?.id ?? null)
        : null

      const { user, nextPath } = await this.oauthService.completeCallback(
        payload.provider,
        {
          code: payload.code,
          state: payload.state,
          error: payload.error,
          errorDescription: payload.error_description,
        },
        transaction,
        currentUserId
      )

      await auth.use('web').login(user)

      return response.redirect().withQs(false).toPath(`${this.oauthService.webAppUrl}${nextPath}`)
    } catch (error) {
      const errorCode =
        error instanceof DomainException && error.code ? error.code : 'E_OAUTH_CALLBACK_FAILED'
      const failureUrl = new URL(`${this.oauthService.webAppUrl}/login`)
      failureUrl.searchParams.set('error', errorCode)
      failureUrl.searchParams.set('provider', rawProvider)

      return response.redirect().withQs(false).toPath(failureUrl.toString())
    }
  }
}
