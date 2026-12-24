import type { AuthProviderDescriptor, OAuthProviderName } from '@toktaken/shared'

export type FetchLike = typeof globalThis.fetch

export interface OAuthExternalProfile {
  provider: OAuthProviderName
  providerAccountId: string
  displayName: string
  email: string | null
  phoneNumber: string | null
  avatarUrl: string | null
  rawProfile: Record<string, unknown>
}

export interface OAuthAuthorizationUrlParams {
  state: string
  nonce?: string
  codeChallenge?: string
}

export interface OAuthCodeExchangeParams {
  code: string
  codeVerifier?: string
}

/**
 * Storage- and framework-agnostic contract for third-party OAuth 2.0 / OIDC login providers.
 */
export abstract class OAuthProviderContract {
  abstract readonly name: OAuthProviderName
  abstract readonly label: string
  abstract readonly description: string
  abstract readonly usesPkce: boolean

  abstract isConfigured(): boolean
  abstract buildAuthorizationUrl(params: OAuthAuthorizationUrlParams): string
  abstract exchangeCodeForProfile(params: OAuthCodeExchangeParams): Promise<OAuthExternalProfile>

  toDescriptor(): AuthProviderDescriptor {
    return {
      id: this.name,
      label: this.label,
      description: this.description,
      enabled: this.isConfigured(),
      redirectPath: `/api/v1/auth/oauth/${this.name}/redirect`,
    }
  }
}
