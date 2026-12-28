import { DateTime } from 'luxon'
import type {
  ApproveDeviceAuthSessionRecordDto,
  CreateDeviceAuthSessionRecordDto,
} from '#dtos/device_auth_dto'
import DeviceAuthSession from '#models/device_auth_session'

/**
 * Control-plane repository for CLI/device OAuth2-like authorization sessions.
 */
export default class DeviceAuthSessionRepository {
  async create(input: CreateDeviceAuthSessionRecordDto): Promise<DeviceAuthSession> {
    return DeviceAuthSession.create({
      id: input.id,
      sessionToken: input.sessionToken,
      pollTokenHash: input.pollTokenHash,
      codeChallenge: input.codeChallenge,
      suggestedName: input.suggestedName,
      suggestedKind: input.suggestedKind,
      clientName: input.clientName,
      status: 'pending',
      approvedByUserId: null,
      deviceId: null,
      authorizationCodeHash: null,
      encryptedDeviceKey: null,
      exchangeAttempts: 0,
      expiresAt: input.expiresAt,
      codeExpiresAt: null,
      approvedAt: null,
      exchangedAt: null,
      deniedAt: null,
    })
  }

  async findBySessionToken(sessionToken: string): Promise<DeviceAuthSession | null> {
    return DeviceAuthSession.query().where('sessionToken', sessionToken).preload('device').first()
  }

  async findByPollTokenHash(pollTokenHash: string): Promise<DeviceAuthSession | null> {
    return DeviceAuthSession.query().where('pollTokenHash', pollTokenHash).preload('device').first()
  }

  async markApprovedIfPending(
    sessionId: string,
    payload: ApproveDeviceAuthSessionRecordDto
  ): Promise<boolean> {
    const updatedCount = await DeviceAuthSession.query()
      .where('id', sessionId)
      .where('status', 'pending')
      .update({
        status: 'approved',
        approved_by_user_id: payload.approvedByUserId,
        device_id: payload.deviceId,
        authorization_code_hash: payload.authorizationCodeHash,
        encrypted_device_key: payload.encryptedDeviceKey,
        approved_at: payload.approvedAt.toJSDate(),
        code_expires_at: payload.codeExpiresAt.toJSDate(),
        updated_at: payload.approvedAt.toJSDate(),
      })

    return normalizeUpdatedCount(updatedCount) > 0
  }

  async markDeniedIfPending(sessionId: string, deniedAt: DateTime): Promise<boolean> {
    const updatedCount = await DeviceAuthSession.query()
      .where('id', sessionId)
      .where('status', 'pending')
      .update({
        status: 'denied',
        denied_at: deniedAt.toJSDate(),
        updated_at: deniedAt.toJSDate(),
      })

    return normalizeUpdatedCount(updatedCount) > 0
  }

  async consumeExchangeIfApproved(sessionId: string, exchangedAt: DateTime): Promise<boolean> {
    const updatedCount = await DeviceAuthSession.query()
      .where('id', sessionId)
      .where('status', 'approved')
      .whereNotNull('encrypted_device_key')
      .update({
        status: 'exchanged',
        encrypted_device_key: null,
        exchanged_at: exchangedAt.toJSDate(),
        updated_at: exchangedAt.toJSDate(),
      })

    return normalizeUpdatedCount(updatedCount) > 0
  }

  async incrementExchangeAttempts(
    sessionId: string,
    nextAttempts: number,
    maxAttempts: number
  ): Promise<void> {
    const now = DateTime.utc().toJSDate()
    const patch: Record<string, unknown> = {
      exchange_attempts: nextAttempts,
      updated_at: now,
    }
    if (nextAttempts >= maxAttempts) {
      patch.encrypted_device_key = null
    }
    await DeviceAuthSession.query().where('id', sessionId).update(patch)
  }
}

function normalizeUpdatedCount(result: unknown): number {
  if (typeof result === 'number') return result
  if (Array.isArray(result) && typeof result[0] === 'number') return result[0]
  return 0
}
