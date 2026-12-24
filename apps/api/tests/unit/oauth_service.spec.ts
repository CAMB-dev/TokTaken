import { createHash } from 'node:crypto'
import { test } from '@japa/runner'
import { getOAuthFrontendCallbackPath } from '@toktaken/shared'
import { DateTime } from 'luxon'
import type { OAuthExternalProfile } from '#auth/oauth/contracts/oauth_provider_contract'
import GitHubOAuthProvider from '#auth/oauth/drivers/github_oauth_provider'
import LogtoOAuthProvider from '#auth/oauth/drivers/logto_oauth_provider'
import OAuthManager from '#auth/oauth/oauth_manager'
import oauthConfig, { type OAuthConfig } from '#config/oauth'
import {
  OAuthExchangeFailedException,
  OAuthProviderNotConfiguredException,
  OAuthProviderNotFoundException,
  OAuthStateMismatchException,
} from '#exceptions/auth_exception'
import User from '#models/user'
import type UserRepository from '#repositories/user_repository'
import OAuthService from '#services/oauth_service'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fullOAuthConfig: OAuthConfig = {
  webAppUrl: 'http://localhost:3000',
  transactionTtlSeconds: 600,
  providers: {
    github: {
      clientId: 'gh-client-id',
      clientSecret: 'gh-client-secret',
      callbackUrl: `http://localhost:3000${getOAuthFrontendCallbackPath('github')}`,
    },
    logto: {
      endpoint: 'https://auth.example.logto.app/',
      appId: 'logto-app-id',
      appSecret: 'logto-app-secret',
      callbackUrl: `http://localhost:3000${getOAuthFrontendCallbackPath('logto')}`,
      scopes: 'openid profile phone email',
    },
  },
}

class InMemoryUserRepository {
  readonly upsertedProfiles: Array<{
    profile: OAuthExternalProfile
    currentUserId?: number | null
  }> = []
  #nextId = 1
  readonly #usersByAccount = new Map<string, User>()

  async upsertFromOAuthProfile(
    profile: OAuthExternalProfile,
    currentUserId?: number | null
  ): Promise<User> {
    this.upsertedProfiles.push({ profile, currentUserId })
    const key = `${profile.provider}:${profile.providerAccountId}`
    const existing = this.#usersByAccount.get(key)
    if (existing) {
      return existing
    }

    const user = new User()
    user.id = this.#nextId++
    user.displayName = profile.displayName
    user.email = profile.email
    user.phoneNumber = profile.phoneNumber
    user.avatarUrl = profile.avatarUrl
    user.personalSlug = `user-${user.id}`
    user.createdAt = DateTime.utc()
    this.#usersByAccount.set(key, user)
    return user
  }
}

test.group('OAuthManager', () => {
  test('lists GitHub and Logto providers with accurate labels and enabled flags', async ({
    assert,
  }) => {
    const partialConfig: OAuthConfig = {
      webAppUrl: 'http://localhost:3000',
      transactionTtlSeconds: 600,
      providers: {
        github: {
          clientId: 'gh-id',
          clientSecret: 'gh-secret',
          callbackUrl: `http://localhost:3000${getOAuthFrontendCallbackPath('github')}`,
        },
        logto: {
          endpoint: undefined,
          appId: undefined,
          appSecret: undefined,
          callbackUrl: `http://localhost:3000${getOAuthFrontendCallbackPath('logto')}`,
          scopes: 'openid profile phone email',
        },
      },
    }

    const manager = new OAuthManager(partialConfig)
    const providers = manager.listProviders()

    assert.deepEqual(providers, [
      {
        id: 'github',
        label: 'GitHub 登录',
        description: '使用 GitHub 账号快速登录',
        enabled: true,
        redirectPath: '/api/v1/auth/oauth/github/redirect',
      },
      {
        id: 'logto',
        label: '手机号登录',
        description: '通过手机号验证码安全登录',
        enabled: false,
        redirectPath: '/api/v1/auth/oauth/logto/redirect',
      },
    ])
  })

  test('throws OAuthProviderNotFoundException for unknown provider', async ({ assert }) => {
    const manager = new OAuthManager(fullOAuthConfig)
    assert.throws(() => manager.use('gitlab'), OAuthProviderNotFoundException)
  })

  test('derives fixed frontend callback URLs from webAppUrl in oauthConfig', async ({ assert }) => {
    assert.equal(
      oauthConfig.providers.github.callbackUrl,
      `${oauthConfig.webAppUrl}/auth/callback/github`
    )
    assert.equal(
      oauthConfig.providers.logto.callbackUrl,
      `${oauthConfig.webAppUrl}/auth/callback/logto`
    )
  })
})

test.group('GitHubOAuthProvider', () => {
  test('builds GitHub authorization URL and exchanges code with verified primary email fallback', async ({
    assert,
  }) => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    const mockFetch: typeof globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      requests.push({ url, init })

      if (url === 'https://github.com/login/oauth/access_token') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
        assert.equal(body.redirect_uri, 'http://localhost:3000/auth/callback/github')
        return jsonResponse({ access_token: 'gho_test_token', token_type: 'bearer' })
      }

      if (url === 'https://api.github.com/user') {
        return jsonResponse({
          id: 42001,
          login: 'octocat',
          name: 'The Octocat',
          email: null,
          avatar_url: 'https://avatars.githubusercontent.com/u/42001',
        })
      }

      if (url === 'https://api.github.com/user/emails') {
        return jsonResponse([
          { email: 'secondary@example.com', primary: false, verified: true },
          { email: 'unverified@example.com', primary: true, verified: false },
          { email: 'octocat@github.com', primary: true, verified: true },
        ])
      }

      return jsonResponse({ error: 'unexpected url' }, 404)
    }

    const provider = new GitHubOAuthProvider(fullOAuthConfig.providers.github, mockFetch)

    const authUrl = new URL(provider.buildAuthorizationUrl({ state: 'state-gh-123' }))
    assert.equal(authUrl.origin, 'https://github.com')
    assert.equal(authUrl.pathname, '/login/oauth/authorize')
    assert.equal(authUrl.searchParams.get('client_id'), 'gh-client-id')
    assert.equal(
      authUrl.searchParams.get('redirect_uri'),
      'http://localhost:3000/auth/callback/github'
    )
    assert.equal(authUrl.searchParams.get('scope'), 'read:user user:email')
    assert.equal(authUrl.searchParams.get('state'), 'state-gh-123')

    const profile = await provider.exchangeCodeForProfile({ code: 'gh-auth-code' })

    assert.equal(profile.provider, 'github')
    assert.equal(profile.providerAccountId, '42001')
    assert.equal(profile.displayName, 'The Octocat')
    assert.equal(profile.email, 'octocat@github.com')
    assert.isNull(profile.phoneNumber)
    assert.equal(profile.avatarUrl, 'https://avatars.githubusercontent.com/u/42001')
    assert.lengthOf(requests, 3)
  })
})

test.group('LogtoOAuthProvider', () => {
  test('builds OIDC PKCE S256 authorization URL and extracts phone profile via Basic auth token exchange', async ({
    assert,
  }) => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    const mockFetch: typeof globalThis.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      requests.push({ url, init })

      if (url === 'https://auth.example.logto.app/oidc/token') {
        const headers = init?.headers as Record<string, string>
        const expectedBasic = `Basic ${Buffer.from('logto-app-id:logto-app-secret').toString('base64')}`
        assert.equal(headers.Authorization, expectedBasic)
        assert.equal(headers['Content-Type'], 'application/x-www-form-urlencoded')

        const bodyParams = new URLSearchParams(String(init?.body ?? ''))
        assert.equal(bodyParams.get('grant_type'), 'authorization_code')
        assert.equal(bodyParams.get('code'), 'logto-code-123')
        assert.equal(bodyParams.get('code_verifier'), 'verifier-xyz')
        assert.equal(bodyParams.get('redirect_uri'), 'http://localhost:3000/auth/callback/logto')

        return jsonResponse({ access_token: 'logto_access_token_abc', token_type: 'Bearer' })
      }

      if (url === 'https://auth.example.logto.app/oidc/me') {
        const headers = init?.headers as Record<string, string>
        assert.equal(headers.Authorization, 'Bearer logto_access_token_abc')

        return jsonResponse({
          sub: 'logto_user_998',
          phone_number: '+8613812345678',
          name: null,
          username: null,
          email: null,
          picture: 'https://cdn.example.com/avatar.png',
        })
      }

      return jsonResponse({ error: 'unexpected url' }, 404)
    }

    const provider = new LogtoOAuthProvider(fullOAuthConfig.providers.logto, mockFetch)

    const authUrl = new URL(
      provider.buildAuthorizationUrl({
        state: 'state-logto-123',
        nonce: 'nonce-abc',
        codeChallenge: 'challenge-s256',
      })
    )

    assert.equal(authUrl.origin, 'https://auth.example.logto.app')
    assert.equal(authUrl.pathname, '/oidc/auth')
    assert.equal(authUrl.searchParams.get('client_id'), 'logto-app-id')
    assert.equal(
      authUrl.searchParams.get('redirect_uri'),
      'http://localhost:3000/auth/callback/logto'
    )
    assert.equal(authUrl.searchParams.get('response_type'), 'code')
    assert.equal(authUrl.searchParams.get('scope'), 'openid profile phone email')
    assert.equal(authUrl.searchParams.get('state'), 'state-logto-123')
    assert.equal(authUrl.searchParams.get('nonce'), 'nonce-abc')
    assert.equal(authUrl.searchParams.get('code_challenge'), 'challenge-s256')
    assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256')

    const profile = await provider.exchangeCodeForProfile({
      code: 'logto-code-123',
      codeVerifier: 'verifier-xyz',
    })

    assert.equal(profile.provider, 'logto')
    assert.equal(profile.providerAccountId, 'logto_user_998')
    assert.equal(profile.phoneNumber, '+8613812345678')
    assert.isNull(profile.email)
    assert.equal(profile.displayName, '+86138****5678')
    assert.equal(profile.avatarUrl, 'https://cdn.example.com/avatar.png')
    assert.lengthOf(requests, 2)
  })
})

test.group('OAuthService', () => {
  test('sanitizes nextPath to block open redirects', async ({ assert }) => {
    const manager = new OAuthManager(fullOAuthConfig)
    const repo = new InMemoryUserRepository()
    const service = new OAuthService(manager, repo as unknown as UserRepository)

    assert.equal(
      service.sanitizeNextPath('/telemetry?range=24h#overview'),
      '/telemetry?range=24h#overview'
    )
    assert.equal(service.sanitizeNextPath('/'), '/')
    assert.equal(service.sanitizeNextPath(undefined), '/')
    assert.equal(service.sanitizeNextPath('https://evil.example/phish'), '/')
    assert.equal(service.sanitizeNextPath('//evil.example/phish'), '/')
    assert.equal(service.sanitizeNextPath('/\\evil.example'), '/')
    assert.equal(service.sanitizeNextPath('javascript:alert(1)'), '/')
  })

  test('rejects unconfigured provider, state mismatch, expired transaction, and upstream errors', async ({
    assert,
  }) => {
    const unconfiguredManager = new OAuthManager({
      ...fullOAuthConfig,
      providers: {
        ...fullOAuthConfig.providers,
        github: {
          ...fullOAuthConfig.providers.github,
          clientId: undefined,
          clientSecret: undefined,
        },
      },
    })
    const repo = new InMemoryUserRepository()
    const unconfiguredService = new OAuthService(
      unconfiguredManager,
      repo as unknown as UserRepository
    )

    assert.throws(
      () => unconfiguredService.createAuthorizationRequest('github', '/dashboard'),
      OAuthProviderNotConfiguredException
    )

    const manager = new OAuthManager(fullOAuthConfig)
    const service = new OAuthService(manager, repo as unknown as UserRepository)
    const { transaction } = service.createAuthorizationRequest('logto', '/analytics')

    await assert.rejects(
      () => service.completeCallback('logto', { code: 'abc', state: 'wrong-state' }, transaction),
      OAuthStateMismatchException
    )

    await assert.rejects(
      () =>
        service.completeCallback('github', { code: 'abc', state: transaction.state }, transaction),
      OAuthStateMismatchException
    )

    await assert.rejects(
      () =>
        service.completeCallback(
          'logto',
          { code: 'abc', state: transaction.state },
          { ...transaction, expiresAt: Date.now() - 1000 }
        ),
      OAuthStateMismatchException
    )

    await assert.rejects(
      () =>
        service.completeCallback(
          'logto',
          { error: 'access_denied', errorDescription: 'User cancelled login' },
          transaction
        ),
      OAuthExchangeFailedException
    )
  })

  test('completes end-to-end Logto PKCE callback and provisions user via UserRepository', async ({
    assert,
  }) => {
    const mockFetch: typeof globalThis.fetch = async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/oidc/token')) {
        return jsonResponse({ access_token: 'tok_end_to_end' })
      }
      return jsonResponse({
        sub: 'logto_e2e_1',
        name: 'Lin Wei',
        phone_number: '+8613900001234',
        email: 'lin@toktaken.dev',
        picture: null,
      })
    }

    const manager = new OAuthManager(fullOAuthConfig)
    manager.extend(
      'logto',
      () => new LogtoOAuthProvider(fullOAuthConfig.providers.logto, mockFetch)
    )

    const repo = new InMemoryUserRepository()
    const service = new OAuthService(manager, repo as unknown as UserRepository)

    const { authorizationUrl, transaction } = service.createAuthorizationRequest(
      'logto',
      '/settings/tokens'
    )

    assert.isString(transaction.codeVerifier)
    assert.isString(transaction.nonce)
    const expectedChallenge = createHash('sha256')
      .update(transaction.codeVerifier!)
      .digest('base64url')
    const parsedUrl = new URL(authorizationUrl)
    assert.equal(parsedUrl.searchParams.get('code_challenge'), expectedChallenge)
    assert.equal(parsedUrl.searchParams.get('code_challenge_method'), 'S256')

    const result = await service.completeCallback(
      'logto',
      { code: 'valid-code', state: transaction.state },
      transaction
    )

    assert.equal(result.nextPath, '/settings/tokens')
    assert.equal(result.user.displayName, 'Lin Wei')
    assert.equal(result.user.phoneNumber, '+8613900001234')
    assert.equal(result.user.email, 'lin@toktaken.dev')
    assert.lengthOf(repo.upsertedProfiles, 1)
    assert.equal(repo.upsertedProfiles[0]?.profile.providerAccountId, 'logto_e2e_1')
  })
})
