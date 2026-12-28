import { test } from '@japa/runner'
import type { OrganizationSummary } from '@toktaken/shared'
import { DateTime } from 'luxon'
import OAuthManager from '#auth/oauth/oauth_manager'
import type { OAuthConfig } from '#config/oauth'
import User from '#models/user'
import type OrganizationRepository from '#repositories/organization_repository'
import type UserRepository from '#repositories/user_repository'
import AuthSessionService from '#services/auth_session_service'
import PublicProfileIdCodec from '#services/public_profile_id_codec'

const testOAuthConfig: OAuthConfig = {
  webAppUrl: 'http://localhost:3000',
  transactionTtlSeconds: 600,
  providers: {
    github: {
      clientId: 'gh-client-id',
      clientSecret: 'gh-client-secret',
      callbackUrl: 'http://localhost:3000/auth/callback/github',
    },
    logto: {
      endpoint: undefined,
      appId: undefined,
      appSecret: undefined,
      callbackUrl: 'http://localhost:3000/auth/callback/logto',
      scopes: 'openid profile phone email',
    },
  },
}

function createUser(id: number, displayName: string): User {
  const user = new User()
  user.id = id
  user.displayName = displayName
  user.email = 'hanmo@toktaken.test'
  user.phoneNumber = null
  user.avatarUrl = 'https://example.test/avatar.png'
  user.personalSlug = `user-${id}`
  user.isPublic = false
  user.createdAt = DateTime.fromISO('2026-12-01T00:00:00.000Z', { zone: 'utc' })
  return user
}

class StubUserRepository {
  constructor(private readonly hydratedUser: User | null = null) {}

  async findByIdWithIdentities(_userId: number): Promise<User | null> {
    return this.hydratedUser
  }
}

class StubOrganizationRepository {
  constructor(private readonly organizations: OrganizationSummary[] = []) {}

  async listForUser(_userId: number): Promise<OrganizationSummary[]> {
    return this.organizations
  }
}

test.group('AuthSessionService', () => {
  test('includes memberCount on organization scopes in buildUserProfile availableScopes and activeScope', async ({
    assert,
  }) => {
    const user = createUser(42, 'Hanmo')
    const organizations: OrganizationSummary[] = [
      {
        id: 101,
        slug: 'acme-labs',
        name: 'Acme Labs',
        role: 'owner',
        avatarUrl: 'https://example.test/acme.png',
        memberCount: 7,
        createdAt: '2026-12-02T00:00:00.000Z',
      },
      {
        id: 202,
        slug: 'solo-team',
        name: 'Solo Team',
        role: 'member',
        avatarUrl: null,
        memberCount: 1,
        createdAt: '2026-12-03T00:00:00.000Z',
      },
    ]

    const codec = new PublicProfileIdCodec('test-secret-key-for-auth-session-service')
    const service = new AuthSessionService(
      new OAuthManager(testOAuthConfig),
      new StubUserRepository(user) as unknown as UserRepository,
      new StubOrganizationRepository(organizations) as unknown as OrganizationRepository,
      codec
    )

    const profile = await service.buildUserProfile(user, 'org:acme-labs')
    const expectedSlug = codec.encode(42)

    assert.equal(profile.personalSlug, expectedSlug)
    assert.deepEqual(profile.availableScopes, [
      {
        type: 'personal',
        id: '42',
        slug: expectedSlug,
        name: 'Hanmo',
        avatarUrl: 'https://example.test/avatar.png',
      },
      {
        type: 'organization',
        id: '101',
        slug: 'acme-labs',
        name: 'Acme Labs',
        role: 'owner',
        avatarUrl: 'https://example.test/acme.png',
        memberCount: 7,
      },
      {
        type: 'organization',
        id: '202',
        slug: 'solo-team',
        name: 'Solo Team',
        role: 'member',
        avatarUrl: null,
        memberCount: 1,
      },
    ])

    assert.deepEqual(profile.activeScope, {
      type: 'organization',
      id: '101',
      slug: 'acme-labs',
      name: 'Acme Labs',
      role: 'owner',
      avatarUrl: 'https://example.test/acme.png',
      memberCount: 7,
    })
  })

  test('defaults activeScope to personal scope when no organization scope is requested', async ({
    assert,
  }) => {
    const user = createUser(7, '@Hanmo')
    const organizations: OrganizationSummary[] = [
      {
        id: 303,
        slug: 'core-eng',
        name: 'Core Eng',
        role: 'admin',
        avatarUrl: null,
        memberCount: 12,
        createdAt: '2026-12-04T00:00:00.000Z',
      },
    ]

    const codec = new PublicProfileIdCodec('test-secret-key-for-auth-session-service')
    const service = new AuthSessionService(
      new OAuthManager(testOAuthConfig),
      new StubUserRepository(null) as unknown as UserRepository,
      new StubOrganizationRepository(organizations) as unknown as OrganizationRepository,
      codec
    )

    const session = await service.buildSessionResponse(user)

    assert.isTrue(session.authenticated)
    assert.isNotNull(session.user)
    assert.equal(session.user!.activeScope.type, 'personal')
    assert.equal(session.user!.activeScope.name, '@Hanmo')
    assert.isUndefined(session.user!.activeScope.memberCount)
    assert.equal(session.user!.availableScopes[1]?.memberCount, 12)
  })
})
