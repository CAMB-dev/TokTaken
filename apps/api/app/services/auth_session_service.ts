import { inject } from '@adonisjs/core'
import type {
  AnalyticsScopeRef,
  AuthSessionResponse,
  AuthUserProfile,
  LinkedIdentitySummary,
  OAuthProviderName,
} from '@toktaken/shared'
import OAuthManager from '#auth/oauth/oauth_manager'
import type User from '#models/user'
import OrganizationRepository from '#repositories/organization_repository'
import UserRepository from '#repositories/user_repository'
import PublicProfileIdCodec from '#services/public_profile_id_codec'

@inject()
export default class AuthSessionService {
  constructor(
    private readonly oauthManager: OAuthManager,
    private readonly userRepository: UserRepository,
    private readonly organizationRepository: OrganizationRepository,
    private readonly publicProfileIdCodec: PublicProfileIdCodec
  ) {}

  async buildUserProfile(user: User, requestedScope?: string | null): Promise<AuthUserProfile> {
    const hydratedUser = (await this.userRepository.findByIdWithIdentities(user.id)) ?? user
    const organizations = await this.organizationRepository.listForUser(hydratedUser.id)
    const publicProfileId = this.publicProfileIdCodec.encode(hydratedUser.id)

    const personalScope: AnalyticsScopeRef = {
      type: 'personal',
      id: String(hydratedUser.id),
      slug: publicProfileId,
      name: hydratedUser.displayName,
      avatarUrl: hydratedUser.avatarUrl,
    }

    const organizationScopes: AnalyticsScopeRef[] = organizations.map((org) => ({
      type: 'organization',
      id: String(org.id),
      slug: org.slug,
      name: org.name,
      role: org.role,
      avatarUrl: org.avatarUrl,
      memberCount: org.memberCount,
    }))

    const availableScopes: AnalyticsScopeRef[] = [personalScope, ...organizationScopes]
    const activeScope = this.resolveActiveScope(availableScopes, personalScope, requestedScope)

    const identities: LinkedIdentitySummary[] = (hydratedUser.identities ?? []).map((identity) => ({
      provider: identity.provider as OAuthProviderName,
      providerAccountId: identity.providerAccountId,
      displayName: identity.displayName,
      email: identity.email,
      phoneNumber: identity.phoneNumber,
      avatarUrl: identity.avatarUrl,
      lastLoginAt: identity.lastLoginAt?.toISO() ?? null,
      connectedAt: identity.createdAt.toISO() ?? new Date().toISOString(),
    }))

    return {
      id: hydratedUser.id,
      displayName: hydratedUser.displayName,
      email: hydratedUser.email,
      phoneNumber: hydratedUser.phoneNumber,
      avatarUrl: hydratedUser.avatarUrl,
      personalSlug: publicProfileId,
      isPublic: Boolean(hydratedUser.isPublic),
      initials: hydratedUser.initials,
      identities,
      activeScope,
      availableScopes,
      createdAt: hydratedUser.createdAt.toISO() ?? new Date().toISOString(),
    }
  }

  async buildSessionResponse(
    user: User | null,
    requestedScope?: string | null
  ): Promise<AuthSessionResponse> {
    const providers = this.oauthManager.listProviders()

    if (!user) {
      return {
        authenticated: false,
        user: null,
        providers,
      }
    }

    const profile = await this.buildUserProfile(user, requestedScope)

    return {
      authenticated: true,
      user: profile,
      providers,
    }
  }

  private resolveActiveScope(
    availableScopes: AnalyticsScopeRef[],
    fallbackScope: AnalyticsScopeRef,
    requestedScope?: string | null
  ): AnalyticsScopeRef {
    const normalized = requestedScope?.trim()
    if (!normalized || normalized === 'personal') {
      return fallbackScope
    }

    const [rawType, rawTarget] = normalized.split(':', 2)
    if (!rawTarget) {
      return fallbackScope
    }

    const target = rawTarget.trim()
    if (rawType === 'organization' || rawType === 'org') {
      const matched = availableScopes.find(
        (scope) => scope.type === 'organization' && (scope.id === target || scope.slug === target)
      )
      return matched ?? fallbackScope
    }

    if (rawType === 'personal' && (fallbackScope.id === target || fallbackScope.slug === target)) {
      return fallbackScope
    }

    return fallbackScope
  }
}
