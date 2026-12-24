import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { inject } from '@adonisjs/core'
import type { AuthProviderDescriptor } from '@toktaken/shared'
import OAuthManager from '#auth/oauth/oauth_manager'
import type {
  OAuthAuthorizationRequestResult,
  OAuthCallbackPayload,
  OAuthCallbackResult,
  OAuthTransactionState,
} from '#dtos/oauth_dto'
import {
  OAuthExchangeFailedException,
  OAuthProviderNotConfiguredException,
  OAuthStateMismatchException,
} from '#exceptions/auth_exception'
import UserRepository from '#repositories/user_repository'

@inject()
export default class OAuthService {
  constructor(
    private readonly oauthManager: OAuthManager,
    private readonly userRepository: UserRepository
  ) {}

  get webAppUrl(): string {
    return this.oauthManager.webAppUrl
  }

  listProviders(): AuthProviderDescriptor[] {
    return this.oauthManager.listProviders()
  }

  /**
   * Prevents open-redirect attacks by permitting only relative paths under the SPA origin.
   */
  sanitizeNextPath(next?: string | null): string {
    if (!next) {
      return '/'
    }

    const trimmed = next.trim()
    if (
      !trimmed.startsWith('/') ||
      trimmed.startsWith('//') ||
      trimmed.includes('\\') ||
      /[\r\n]/.test(trimmed)
    ) {
      return '/'
    }

    try {
      const baseOrigin = 'http://toktaken.local'
      const parsed = new URL(trimmed, baseOrigin)
      if (parsed.origin !== baseOrigin) {
        return '/'
      }
      return `${parsed.pathname}${parsed.search}${parsed.hash}`
    } catch {
      return '/'
    }
  }

  createAuthorizationRequest(
    providerName: string,
    nextPath?: string | null
  ): OAuthAuthorizationRequestResult {
    const provider = this.oauthManager.use(providerName)
    if (!provider.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(provider.name)
    }

    const safeNextPath = this.sanitizeNextPath(nextPath)
    const state = randomBytes(32).toString('base64url')
    const now = Date.now()
    const expiresAt = now + this.oauthManager.transactionTtlSeconds * 1000

    if (provider.usesPkce) {
      const nonce = randomBytes(24).toString('base64url')
      const codeVerifier = randomBytes(32).toString('base64url')
      const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url')

      const authorizationUrl = provider.buildAuthorizationUrl({
        state,
        nonce,
        codeChallenge,
      })

      return {
        authorizationUrl,
        transaction: {
          provider: provider.name,
          state,
          nonce,
          codeVerifier,
          nextPath: safeNextPath,
          createdAt: now,
          expiresAt,
        },
      }
    }

    const authorizationUrl = provider.buildAuthorizationUrl({ state })

    return {
      authorizationUrl,
      transaction: {
        provider: provider.name,
        state,
        nextPath: safeNextPath,
        createdAt: now,
        expiresAt,
      },
    }
  }

  async completeCallback(
    providerName: string,
    params: OAuthCallbackPayload,
    transaction: OAuthTransactionState | null | undefined,
    currentUserId?: number | null
  ): Promise<OAuthCallbackResult> {
    const provider = this.oauthManager.use(providerName)
    if (!provider.isConfigured()) {
      throw new OAuthProviderNotConfiguredException(provider.name)
    }

    if (params.error) {
      throw new OAuthExchangeFailedException(provider.name, params.errorDescription || params.error)
    }

    if (
      !transaction ||
      transaction.provider !== provider.name ||
      !params.state ||
      !safeStringEquals(transaction.state, params.state)
    ) {
      throw new OAuthStateMismatchException(provider.name)
    }

    if (Date.now() > transaction.expiresAt) {
      throw new OAuthStateMismatchException(
        provider.name,
        'OAuth login transaction has expired. Please try again.'
      )
    }

    const code = params.code?.trim()
    if (!code) {
      throw new OAuthExchangeFailedException(
        provider.name,
        'Missing authorization code in callback.'
      )
    }

    const profile = await provider.exchangeCodeForProfile({
      code,
      codeVerifier: transaction.codeVerifier,
    })

    const user = await this.userRepository.upsertFromOAuthProfile(profile, currentUserId)

    return {
      user,
      nextPath: this.sanitizeNextPath(transaction.nextPath),
    }
  }
}

function safeStringEquals(expected: string, actual: string): boolean {
  const expectedBuffer = Buffer.from(expected)
  const actualBuffer = Buffer.from(actual)
  if (expectedBuffer.length !== actualBuffer.length) {
    return false
  }
  return timingSafeEqual(expectedBuffer, actualBuffer)
}
