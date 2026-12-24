import type { AnalyticsScopeRef } from '../scope/scope.js'

export type OAuthProviderName = 'github' | 'logto'

export interface AuthProviderDescriptor {
  id: OAuthProviderName
  label: string
  description: string
  enabled: boolean
  redirectPath: string
}

export interface LinkedIdentitySummary {
  provider: OAuthProviderName
  providerAccountId: string
  displayName: string | null
  email: string | null
  phoneNumber: string | null
  avatarUrl: string | null
  lastLoginAt: string | null
  connectedAt: string
}

export interface AuthUserProfile {
  id: number
  displayName: string
  email: string | null
  phoneNumber: string | null
  avatarUrl: string | null
  personalSlug: string | null
  initials: string
  identities: LinkedIdentitySummary[]
  activeScope: AnalyticsScopeRef
  availableScopes: AnalyticsScopeRef[]
  createdAt: string
}

export interface AuthSessionResponse {
  authenticated: boolean
  user: AuthUserProfile | null
  providers: AuthProviderDescriptor[]
}

export interface AuthLogoutResponse {
  loggedOut: boolean
}
