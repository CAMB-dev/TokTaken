export type PatScope =
  | 'telemetry:write'
  | 'telemetry:read'
  | 'analytics:read'
  | 'org:read'
  | 'pat:manage'

export interface PersonalAccessTokenSummary {
  id: number
  name: string
  tokenPrefix: string
  scopes: PatScope[]
  organizationId: number | null
  lastUsedAt: string | null
  expiresAt: string | null
  createdAt: string
}

export interface CreatePersonalAccessTokenRequest {
  name: string
  scopes: PatScope[]
  organizationId?: number | null
  expiresInDays?: number | null
}

export interface CreatePersonalAccessTokenResponse {
  token: PersonalAccessTokenSummary
  plainTextToken: string
}
