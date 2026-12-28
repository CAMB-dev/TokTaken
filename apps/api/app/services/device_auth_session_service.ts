import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { inject } from '@adonisjs/core'
import {
  DEVICE_AUTH_CODE_PREFIX,
  DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS,
  DEVICE_AUTH_POLL_TOKEN_PREFIX,
  getDeviceAuthPath,
  type ApproveDeviceAuthSessionRequest,
  type ApproveDeviceAuthSessionResponse,
  type CreateDeviceAuthSessionRequest,
  type CreateDeviceAuthSessionResponse,
  type DenyDeviceAuthSessionResponse,
  type DeviceAuthSessionPreviewResponse,
  type DeviceAuthSessionStatus,
  type DeviceKind,
  type ExchangeDeviceAuthCodeRequest,
  type ExchangeDeviceAuthCodeResponse,
  type PollDeviceAuthSessionRequest,
  type PollDeviceAuthSessionResponse,
} from '@toktaken/shared'
import { DateTime } from 'luxon'
import DeviceAuthSecretCipher from '#auth/device/device_auth_secret_cipher'
import {
  DeviceAlreadyRevokedException,
  DeviceAuthExchangeInvalidException,
  DeviceAuthSessionInvalidException,
  DeviceNotFoundException,
} from '#exceptions/device_exception'
import type DeviceAuthSession from '#models/device_auth_session'
import DeviceAuthSessionRepository from '#repositories/device_auth_session_repository'
import DeviceService from '#services/device_service'
import env from '#start/env'

const SESSION_TTL_MINUTES = 10
const CODE_TTL_MINUTES = 10
const MAX_EXCHANGE_ATTEMPTS = 5
const VALID_DEVICE_KINDS: ReadonlySet<DeviceKind> = new Set([
  'desktop',
  'mac',
  'server',
  'vm',
  'other',
])

@inject()
export default class DeviceAuthSessionService {
  constructor(
    private readonly sessionRepository: DeviceAuthSessionRepository,
    private readonly deviceService: DeviceService,
    private readonly secretCipher: DeviceAuthSecretCipher
  ) {}

  async createSession(
    payload: CreateDeviceAuthSessionRequest
  ): Promise<CreateDeviceAuthSessionResponse> {
    const now = DateTime.utc()
    const expiresAt = now.plus({ minutes: SESSION_TTL_MINUTES })
    const sessionToken = randomBytes(24).toString('base64url')
    const pollToken = `${DEVICE_AUTH_POLL_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`
    const pollTokenHash = sha256Hex(pollToken)

    const session = await this.sessionRepository.create({
      id: randomUUID(),
      sessionToken,
      pollTokenHash,
      codeChallenge: payload.codeChallenge.trim(),
      suggestedName: normalizeOptionalText(payload.suggestedName),
      suggestedKind: normalizeDeviceKind(payload.suggestedKind),
      clientName: normalizeOptionalText(payload.clientName),
      expiresAt,
    })

    const authorizePath = getDeviceAuthPath(session.sessionToken)
    const webAppBaseUrl = (env.get('WEB_APP_URL') || 'http://localhost:3000').replace(/\/+$/, '')

    return {
      sessionToken: session.sessionToken,
      pollToken,
      pollIntervalMs: DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS,
      authorizePath,
      authorizeUrl: `${webAppBaseUrl}${authorizePath}`,
      expiresAt: session.expiresAt.toISO() ?? expiresAt.toISO()!,
    }
  }

  async previewSession(sessionToken: string): Promise<DeviceAuthSessionPreviewResponse> {
    const session = await this.sessionRepository.findBySessionToken(sessionToken)
    if (!session) {
      return {
        status: 'invalid',
        suggestedName: null,
        suggestedKind: 'other',
        clientName: null,
        expiresAt: null,
        deviceName: null,
      }
    }

    const effectiveStatus = this.resolveEffectiveStatus(session, DateTime.utc())

    return {
      status: effectiveStatus,
      suggestedName: session.suggestedName ?? null,
      suggestedKind: normalizeDeviceKind(session.suggestedKind),
      clientName: session.clientName ?? null,
      expiresAt: session.expiresAt.toISO() ?? null,
      deviceName: session.device?.name ?? null,
    }
  }

  async approveSession(
    userId: number,
    sessionToken: string,
    payload: ApproveDeviceAuthSessionRequest
  ): Promise<ApproveDeviceAuthSessionResponse> {
    const session = await this.sessionRepository.findBySessionToken(sessionToken)
    if (!session) {
      throw new DeviceAuthSessionInvalidException('not_found')
    }

    const now = DateTime.utc()
    this.assertPendingAndNotExpired(session, now)

    const created = await this.deviceService.createDevice(userId, {
      name: payload.name,
      kind: payload.kind,
      description: payload.description ?? null,
      organizationId: null,
    })

    const authorizationCode = `${DEVICE_AUTH_CODE_PREFIX}${randomBytes(24).toString('base64url')}`
    const authorizationCodeHash = sha256Hex(authorizationCode)
    const encryptedDeviceKey = this.secretCipher.encrypt(created.deviceKey)
    const codeExpiresAt = now.plus({ minutes: CODE_TTL_MINUTES })

    const updated = await this.sessionRepository.markApprovedIfPending(session.id, {
      approvedByUserId: userId,
      deviceId: created.device.id,
      authorizationCodeHash,
      encryptedDeviceKey,
      approvedAt: now,
      codeExpiresAt,
    })

    if (!updated) {
      await this.deviceService.deleteDevice(userId, created.device.id).catch(() => undefined)
      const latest = await this.sessionRepository.findBySessionToken(sessionToken)
      if (!latest) {
        throw new DeviceAuthSessionInvalidException('not_found')
      }
      this.assertPendingAndNotExpired(latest, DateTime.utc())
      throw new DeviceAuthSessionInvalidException('already_approved')
    }

    return {
      device: created.device,
      deviceKey: created.deviceKey,
      authorizationCode,
      codeExpiresAt: codeExpiresAt.toISO()!,
    }
  }

  async denySession(sessionToken: string): Promise<DenyDeviceAuthSessionResponse> {
    const session = await this.sessionRepository.findBySessionToken(sessionToken)
    if (!session) {
      throw new DeviceAuthSessionInvalidException('not_found')
    }

    const now = DateTime.utc()
    this.assertPendingAndNotExpired(session, now)

    const updated = await this.sessionRepository.markDeniedIfPending(session.id, now)
    if (!updated) {
      const latest = await this.sessionRepository.findBySessionToken(sessionToken)
      if (latest) {
        this.assertPendingAndNotExpired(latest, DateTime.utc())
      }
      throw new DeviceAuthSessionInvalidException('denied')
    }

    return { status: 'denied' }
  }

  async pollSession(payload: PollDeviceAuthSessionRequest): Promise<PollDeviceAuthSessionResponse> {
    const session = await this.sessionRepository.findByPollTokenHash(
      sha256Hex(payload.pollToken.trim())
    )
    if (!session) {
      throw new DeviceAuthSessionInvalidException('not_found')
    }

    if (session.exchangeAttempts >= MAX_EXCHANGE_ATTEMPTS) {
      throw new DeviceAuthExchangeInvalidException('too_many_attempts')
    }

    const verifierMatches = timingSafeEqualUtf8(
      computePkceChallenge(payload.codeVerifier.trim()),
      session.codeChallenge
    )

    if (!verifierMatches) {
      const nextAttempts = session.exchangeAttempts + 1
      await this.sessionRepository.incrementExchangeAttempts(
        session.id,
        nextAttempts,
        MAX_EXCHANGE_ATTEMPTS
      )
      if (nextAttempts >= MAX_EXCHANGE_ATTEMPTS) {
        throw new DeviceAuthExchangeInvalidException('too_many_attempts')
      }
      throw new DeviceAuthExchangeInvalidException('invalid_credentials')
    }

    const now = DateTime.utc()

    if (session.status === 'denied') {
      return { status: 'denied' }
    }
    if (session.status === 'exchanged') {
      return { status: 'exchanged' }
    }
    if (session.status === 'pending') {
      if (session.expiresAt.toMillis() <= now.toMillis()) {
        return { status: 'expired' }
      }
      return {
        status: 'pending',
        expiresAt: session.expiresAt.toISO()!,
        pollIntervalMs: DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS,
      }
    }
    if (session.status === 'approved') {
      if (
        !session.codeExpiresAt ||
        session.codeExpiresAt.toMillis() <= now.toMillis() ||
        !session.encryptedDeviceKey
      ) {
        return { status: 'expired' }
      }

      if (session.approvedByUserId === null || !session.deviceId) {
        throw new DeviceNotFoundException(session.deviceId ?? 'unknown')
      }

      const device = await this.deviceService.getDevice(session.approvedByUserId, session.deviceId)
      if (device.status === 'revoked') {
        throw new DeviceAlreadyRevokedException(device.id)
      }

      const encryptedKey = session.encryptedDeviceKey
      const consumed = await this.sessionRepository.consumeExchangeIfApproved(session.id, now)
      if (!consumed) {
        return { status: 'exchanged' }
      }

      const decryptedKey = this.secretCipher.decrypt(encryptedKey)
      if (!decryptedKey) {
        return { status: 'expired' }
      }

      return {
        status: 'approved',
        device,
        deviceKey: decryptedKey,
      }
    }

    return { status: 'expired' }
  }

  async exchangeCode(
    payload: ExchangeDeviceAuthCodeRequest
  ): Promise<ExchangeDeviceAuthCodeResponse> {
    const session = await this.sessionRepository.findBySessionToken(payload.sessionToken)
    if (!session) {
      throw new DeviceAuthSessionInvalidException('not_found')
    }

    const now = DateTime.utc()
    if (session.status === 'pending') {
      if (session.expiresAt.toMillis() <= now.toMillis()) {
        throw new DeviceAuthSessionInvalidException('expired')
      }
      throw new DeviceAuthExchangeInvalidException('not_approved')
    }
    if (session.status === 'denied') {
      throw new DeviceAuthSessionInvalidException('denied')
    }
    if (session.status === 'exchanged') {
      throw new DeviceAuthSessionInvalidException('already_exchanged')
    }

    if (session.exchangeAttempts >= MAX_EXCHANGE_ATTEMPTS) {
      throw new DeviceAuthExchangeInvalidException('too_many_attempts')
    }

    if (
      !session.codeExpiresAt ||
      session.codeExpiresAt.toMillis() <= now.toMillis() ||
      !session.encryptedDeviceKey ||
      !session.authorizationCodeHash
    ) {
      throw new DeviceAuthExchangeInvalidException('code_expired')
    }

    const codeMatches = timingSafeEqualUtf8(
      sha256Hex(payload.authorizationCode.trim()),
      session.authorizationCodeHash
    )
    const verifierMatches = timingSafeEqualUtf8(
      computePkceChallenge(payload.codeVerifier.trim()),
      session.codeChallenge
    )

    if (!codeMatches || !verifierMatches) {
      const nextAttempts = session.exchangeAttempts + 1
      await this.sessionRepository.incrementExchangeAttempts(
        session.id,
        nextAttempts,
        MAX_EXCHANGE_ATTEMPTS
      )
      if (nextAttempts >= MAX_EXCHANGE_ATTEMPTS) {
        throw new DeviceAuthExchangeInvalidException('too_many_attempts')
      }
      throw new DeviceAuthExchangeInvalidException('invalid_credentials')
    }

    if (session.approvedByUserId === null || !session.deviceId) {
      throw new DeviceNotFoundException(session.deviceId ?? 'unknown')
    }

    const device = await this.deviceService.getDevice(session.approvedByUserId, session.deviceId)
    if (device.status === 'revoked') {
      throw new DeviceAlreadyRevokedException(device.id)
    }

    const encryptedKey = session.encryptedDeviceKey
    const consumed = await this.sessionRepository.consumeExchangeIfApproved(session.id, now)
    if (!consumed) {
      throw new DeviceAuthSessionInvalidException('already_exchanged')
    }

    const decryptedKey = this.secretCipher.decrypt(encryptedKey)
    if (!decryptedKey) {
      throw new DeviceAuthExchangeInvalidException('code_expired')
    }

    return {
      device,
      deviceKey: decryptedKey,
    }
  }

  private resolveEffectiveStatus(
    session: DeviceAuthSession,
    now: DateTime
  ): DeviceAuthSessionStatus {
    if (session.status === 'denied') return 'denied'
    if (session.status === 'exchanged') return 'exchanged'
    if (session.status === 'approved') {
      if (
        !session.codeExpiresAt ||
        session.codeExpiresAt.toMillis() <= now.toMillis() ||
        session.exchangeAttempts >= MAX_EXCHANGE_ATTEMPTS
      ) {
        return 'expired'
      }
      return 'approved'
    }
    if (session.expiresAt.toMillis() <= now.toMillis()) {
      return 'expired'
    }
    return 'pending'
  }

  private assertPendingAndNotExpired(session: DeviceAuthSession, now: DateTime): void {
    if (session.status === 'approved') {
      throw new DeviceAuthSessionInvalidException('already_approved')
    }
    if (session.status === 'denied') {
      throw new DeviceAuthSessionInvalidException('denied')
    }
    if (session.status === 'exchanged') {
      throw new DeviceAuthSessionInvalidException('already_exchanged')
    }
    if (session.expiresAt.toMillis() <= now.toMillis()) {
      throw new DeviceAuthSessionInvalidException('expired')
    }
  }
}

export function computePkceChallenge(codeVerifier: string): string {
  return createHash('sha256').update(codeVerifier, 'utf8').digest('base64url')
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

function timingSafeEqualUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8')
  const bufB = Buffer.from(b, 'utf8')
  if (bufA.length !== bufB.length) {
    return false
  }
  return timingSafeEqual(bufA, bufB)
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeDeviceKind(kind: string | undefined | null): DeviceKind {
  return kind && VALID_DEVICE_KINDS.has(kind as DeviceKind) ? (kind as DeviceKind) : 'other'
}
