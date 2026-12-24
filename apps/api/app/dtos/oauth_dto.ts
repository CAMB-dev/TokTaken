import type { OAuthProviderName } from '@toktaken/shared'
import type User from '#models/user'

export interface OAuthTransactionState {
  provider: OAuthProviderName
  state: string
  nonce?: string
  codeVerifier?: string
  nextPath: string
  createdAt: number
  expiresAt: number
}

export interface OAuthAuthorizationRequestResult {
  authorizationUrl: string
  transaction: OAuthTransactionState
}

export interface OAuthCallbackPayload {
  code?: string | null
  state?: string | null
  error?: string | null
  errorDescription?: string | null
}

export interface OAuthCallbackResult {
  user: User
  nextPath: string
}
