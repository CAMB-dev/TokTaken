import type { AnalyticsScopeRef } from '../scope/scope.js'

export type OAuthProviderName = 'github' | 'logto'

export const OAUTH_FRONTEND_CALLBACK_PATH_PREFIX = '/auth/callback' as const

export function getOAuthFrontendCallbackPath(provider: OAuthProviderName): string {
  return `${OAUTH_FRONTEND_CALLBACK_PATH_PREFIX}/${provider}`
}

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
  isPublic: boolean
  initials: string
  identities: LinkedIdentitySummary[]
  activeScope: AnalyticsScopeRef
  availableScopes: AnalyticsScopeRef[]
  createdAt: string
}

export interface UpdateProfileVisibilityRequest {
  isPublic: boolean
}

export interface UpdateProfileVisibilityResponse {
  isPublic: boolean
  personalSlug: string | null
}

export interface AuthSessionResponse {
  authenticated: boolean
  user: AuthUserProfile | null
  providers: AuthProviderDescriptor[]
}

export interface AuthLogoutResponse {
  loggedOut: boolean
}

export interface OAuthCallbackRequest {
  code?: string
  state?: string
  error?: string
  errorDescription?: string
}

export interface OAuthCallbackResponse {
  user: AuthUserProfile
  nextPath: string
}
