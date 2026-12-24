import { type AccessToken, DbAccessTokensProvider } from '@adonisjs/auth/access_tokens'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import { UserSchema } from '#database/schema'
import OrganizationMember from '#models/organization_member'
import UserIdentity from '#models/user_identity'

export default class User extends UserSchema {
  static accessTokens = DbAccessTokensProvider.forModel(User)
  declare currentAccessToken?: AccessToken

  @hasMany(() => UserIdentity)
  declare identities: HasMany<typeof UserIdentity>

  @hasMany(() => OrganizationMember)
  declare organizationMemberships: HasMany<typeof OrganizationMember>

  get initials(): string {
    const source = this.displayName?.trim() || this.email?.split('@')[0] || this.phoneNumber || 'TT'
    const parts = source.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase()
    }
    return source.slice(0, 2).toUpperCase()
  }
}
