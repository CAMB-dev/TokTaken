import { randomBytes } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { OAuthProviderName } from '@toktaken/shared'
import { DateTime } from 'luxon'
import type { OAuthExternalProfile } from '#auth/oauth/contracts/oauth_provider_contract'
import User from '#models/user'
import UserIdentity from '#models/user_identity'

/**
 * Control-plane relational repository for User and UserIdentity persistence (PostgreSQL / Lucid).
 * Services MUST access Lucid models through repositories rather than querying models directly.
 */
export default class UserRepository {
  async findByIdWithIdentities(userId: number): Promise<User | null> {
    return User.query()
      .where('id', userId)
      .preload('identities', (query) => {
        query.orderBy('createdAt', 'asc')
      })
      .first()
  }

  async findPublicBySlug(slug: string): Promise<User | null> {
    const normalized = slug.trim().toLowerCase()
    if (!normalized) return null

    return User.query().where('personalSlug', normalized).where('isPublic', true).first()
  }

  async listPublicProfiles(): Promise<User[]> {
    return User.query().where('isPublic', true).whereNotNull('personalSlug').orderBy('id', 'asc')
  }

  async updateVisibility(userId: number, isPublic: boolean): Promise<User> {
    return db.transaction(async (trx) => {
      const user = await User.findOrFail(userId, { client: trx })
      user.isPublic = isPublic

      if (!user.personalSlug) {
        user.personalSlug = await this.generateUniquePersonalSlugFromUser(user, trx)
      }

      await user.useTransaction(trx).save()
      return user
    })
  }

  async findIdentity(
    provider: OAuthProviderName,
    providerAccountId: string
  ): Promise<UserIdentity | null> {
    return UserIdentity.query()
      .where('provider', provider)
      .where('providerAccountId', providerAccountId)
      .preload('user', (query) => {
        query.preload('identities', (identitiesQuery) => {
          identitiesQuery.orderBy('createdAt', 'asc')
        })
      })
      .first()
  }

  async upsertFromOAuthProfile(
    profile: OAuthExternalProfile,
    currentUserId?: number | null
  ): Promise<User> {
    return db.transaction(async (trx) => {
      const now = DateTime.utc()
      const existingIdentity = await UserIdentity.query({ client: trx })
        .where('provider', profile.provider)
        .where('providerAccountId', profile.providerAccountId)
        .first()

      if (existingIdentity) {
        existingIdentity.merge({
          displayName: profile.displayName,
          email: profile.email,
          phoneNumber: profile.phoneNumber,
          avatarUrl: profile.avatarUrl,
          rawProfile: profile.rawProfile,
          lastLoginAt: now,
        })
        await existingIdentity.useTransaction(trx).save()

        const user = await User.findOrFail(existingIdentity.userId, { client: trx })
        await this.backfillUserMetadata(user, profile, trx)
        await user.load('identities', (query) => {
          query.orderBy('createdAt', 'asc')
        })
        return user
      }

      const targetUser = await this.resolveOrCreateUser(profile, currentUserId, trx)

      await UserIdentity.create(
        {
          userId: targetUser.id,
          provider: profile.provider,
          providerAccountId: profile.providerAccountId,
          displayName: profile.displayName,
          email: profile.email,
          phoneNumber: profile.phoneNumber,
          avatarUrl: profile.avatarUrl,
          rawProfile: profile.rawProfile,
          lastLoginAt: now,
        },
        { client: trx }
      )

      await targetUser.load('identities', (query) => {
        query.orderBy('createdAt', 'asc')
      })
      return targetUser
    })
  }

  private async resolveOrCreateUser(
    profile: OAuthExternalProfile,
    currentUserId: number | null | undefined,
    trx: TransactionClientContract
  ): Promise<User> {
    if (currentUserId) {
      const currentUser = await User.find(currentUserId, { client: trx })
      if (currentUser) {
        await this.backfillUserMetadata(currentUser, profile, trx)
        return currentUser
      }
    }

    if (profile.email) {
      const userByEmail = await User.query({ client: trx }).where('email', profile.email).first()
      if (userByEmail) {
        await this.backfillUserMetadata(userByEmail, profile, trx)
        return userByEmail
      }
    }

    if (profile.phoneNumber) {
      const userByPhone = await User.query({ client: trx })
        .where('phoneNumber', profile.phoneNumber)
        .first()
      if (userByPhone) {
        await this.backfillUserMetadata(userByPhone, profile, trx)
        return userByPhone
      }
    }

    const personalSlug = await this.generateUniquePersonalSlug(profile, trx)

    return User.create(
      {
        displayName: profile.displayName,
        email: profile.email,
        phoneNumber: profile.phoneNumber,
        avatarUrl: profile.avatarUrl,
        personalSlug,
      },
      { client: trx }
    )
  }

  private async backfillUserMetadata(
    user: User,
    profile: OAuthExternalProfile,
    trx: TransactionClientContract
  ): Promise<void> {
    let dirty = false

    if (!user.avatarUrl && profile.avatarUrl) {
      user.avatarUrl = profile.avatarUrl
      dirty = true
    }

    if (!user.email && profile.email) {
      const emailTaken = await User.query({ client: trx })
        .where('email', profile.email)
        .whereNot('id', user.id)
        .first()
      if (!emailTaken) {
        user.email = profile.email
        dirty = true
      }
    }

    if (!user.phoneNumber && profile.phoneNumber) {
      const phoneTaken = await User.query({ client: trx })
        .where('phoneNumber', profile.phoneNumber)
        .whereNot('id', user.id)
        .first()
      if (!phoneTaken) {
        user.phoneNumber = profile.phoneNumber
        dirty = true
      }
    }

    if (dirty) {
      await user.useTransaction(trx).save()
    }
  }

  private async generateUniquePersonalSlug(
    profile: OAuthExternalProfile,
    trx: TransactionClientContract
  ): Promise<string> {
    const rawCandidate =
      profile.email?.split('@')[0] ||
      profile.displayName ||
      `user-${profile.providerAccountId.slice(0, 8)}`

    const normalizedBase = rawCandidate
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)

    const base = normalizedBase.length >= 2 ? normalizedBase : 'user'

    const existing = await User.query({ client: trx }).where('personalSlug', base).first()
    if (!existing) {
      return base
    }

    const suffix = randomBytes(3).toString('hex')
    return `${base.slice(0, 56)}-${suffix}`
  }

  private async generateUniquePersonalSlugFromUser(
    user: User,
    trx: TransactionClientContract
  ): Promise<string> {
    const rawCandidate = user.email?.split('@')[0] || user.displayName || `user-${user.id}`
    const normalizedBase = rawCandidate
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)

    const base = normalizedBase.length >= 2 ? normalizedBase : `user-${user.id}`
    const existing = await User.query({ client: trx }).where('personalSlug', base).first()
    if (!existing) {
      return base
    }

    const suffix = randomBytes(3).toString('hex')
    return `${base.slice(0, 56)}-${suffix}`
  }
}
