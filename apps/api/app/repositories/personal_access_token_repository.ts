import db from '@adonisjs/lucid/services/db'
import type {
  CreatePersonalAccessTokenRequest,
  CreatePersonalAccessTokenResponse,
  PatScope,
  PersonalAccessTokenSummary,
} from '@toktaken/shared'
import User from '#models/user'

interface AccessTokenRow {
  id: number
  name: string | null
  token_prefix: string | null
  abilities: string
  organization_id: number | null
  last_used_at: Date | string | null
  expires_at: Date | string | null
  created_at: Date | string | null
}

/**
 * Control-plane repository extension point wrapping `User.accessTokens` and PAT metadata columns
 * on `auth_access_tokens` for Personal Access Token (PAT) management.
 */
export default class PersonalAccessTokenRepository {
  async listForUser(user: User): Promise<PersonalAccessTokenSummary[]> {
    const rows = (await db
      .from('auth_access_tokens')
      .select(
        'id',
        'name',
        'token_prefix',
        'abilities',
        'organization_id',
        'last_used_at',
        'expires_at',
        'created_at'
      )
      .where('tokenable_id', user.id)
      .orderBy('created_at', 'desc')) as AccessTokenRow[]

    return rows.map((row) => ({
      id: Number(row.id),
      name: row.name ?? 'Personal Access Token',
      tokenPrefix: row.token_prefix ?? 'oat_',
      scopes: this.parseScopes(row.abilities),
      organizationId: row.organization_id === null ? null : Number(row.organization_id),
      lastUsedAt: toIsoStringOrNull(row.last_used_at),
      expiresAt: toIsoStringOrNull(row.expires_at),
      createdAt: toIsoStringOrNull(row.created_at) ?? new Date().toISOString(),
    }))
  }

  async createForUser(
    user: User,
    request: CreatePersonalAccessTokenRequest
  ): Promise<CreatePersonalAccessTokenResponse> {
    const token = await User.accessTokens.create(user, request.scopes, {
      name: request.name,
      expiresIn: request.expiresInDays ? `${request.expiresInDays} days` : undefined,
    })

    const plainTextToken = token.value!.release()
    const tokenPrefix = plainTextToken.slice(0, 12)
    const organizationId = request.organizationId ?? null

    await db.from('auth_access_tokens').where('id', Number(token.identifier)).update({
      token_prefix: tokenPrefix,
      organization_id: organizationId,
    })

    return {
      token: {
        id: Number(token.identifier),
        name: token.name ?? request.name,
        tokenPrefix,
        scopes: request.scopes,
        organizationId,
        lastUsedAt: token.lastUsedAt ? token.lastUsedAt.toISOString() : null,
        expiresAt: token.expiresAt ? token.expiresAt.toISOString() : null,
        createdAt: token.createdAt.toISOString(),
      },
      plainTextToken,
    }
  }

  async deleteForUser(user: User, tokenId: number): Promise<boolean> {
    const deleted = await User.accessTokens.delete(user, tokenId)
    return deleted > 0
  }

  private parseScopes(abilitiesRaw: string): PatScope[] {
    try {
      const parsed = JSON.parse(abilitiesRaw) as unknown
      if (Array.isArray(parsed)) {
        return parsed.filter((value): value is PatScope => typeof value === 'string')
      }
      return []
    } catch {
      return []
    }
  }
}

function toIsoStringOrNull(value: Date | string | null | undefined): string | null {
  if (!value) {
    return null
  }
  if (value instanceof Date) {
    return value.toISOString()
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}
