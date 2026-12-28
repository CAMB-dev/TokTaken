import { randomBytes } from 'node:crypto'
import { test } from '@japa/runner'
import {
  DEVICE_AUTH_CODE_PREFIX,
  DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS,
  DEVICE_AUTH_POLL_TOKEN_PREFIX,
  type DeviceStatus,
} from '@toktaken/shared'
import { DateTime } from 'luxon'
import type DeviceAuthSecretCipher from '#auth/device/device_auth_secret_cipher'
import DeviceKeyGenerator, { DEVICE_KEY_PREFIX } from '#auth/device/device_key_generator'
import type {
  ApproveDeviceAuthSessionRecordDto,
  CreateDeviceAuthSessionRecordDto,
} from '#dtos/device_auth_dto'
import type {
  CreateDeviceRecordDto,
  RotateDeviceKeyRecordDto,
  UpdateDeviceRecordDto,
} from '#dtos/device_dto'
import {
  DeviceAuthExchangeInvalidException,
  DeviceAuthSessionInvalidException,
} from '#exceptions/device_exception'
import Device from '#models/device'
import DeviceAuthSession from '#models/device_auth_session'
import type DeviceAuthSessionRepository from '#repositories/device_auth_session_repository'
import type DeviceRepository from '#repositories/device_repository'
import type OrganizationRepository from '#repositories/organization_repository'
import DeviceAuthSessionService, {
  computePkceChallenge,
} from '#services/device_auth_session_service'
import DeviceAuthService from '#services/device_auth_service'
import DeviceService from '#services/device_service'
import ModelPricingService from '#services/model_pricing_service'
import type { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'
import MemoryRealtimeTelemetryStore from '#telemetry/realtime/memory_realtime_store'

class FakeCipher implements DeviceAuthSecretCipher {
  encrypt(plaintext: string): string {
    return `enc:${Buffer.from(plaintext, 'utf8').toString('base64')}`
  }

  decrypt(ciphertext: string): string | null {
    if (!ciphertext.startsWith('enc:')) return null
    return Buffer.from(ciphertext.slice(4), 'base64').toString('utf8')
  }
}

class InMemoryDeviceRepository {
  readonly records = new Map<string, Device>()

  async listPersonalByOwner(userId: number, status?: DeviceStatus): Promise<Device[]> {
    return Array.from(this.records.values()).filter(
      (d) =>
        d.ownerUserId === userId && d.organizationId === null && (!status || d.status === status)
    )
  }

  async listByOrganization(): Promise<Device[]> {
    return []
  }

  async findById(deviceId: string): Promise<Device | null> {
    return this.records.get(deviceId) ?? null
  }

  async create(record: CreateDeviceRecordDto): Promise<Device> {
    const device = new Device()
    device.id = record.id
    device.ownerUserId = record.ownerUserId
    device.organizationId = record.organizationId
    device.name = record.name
    device.kind = record.kind
    device.description = record.description
    device.status = record.status
    device.keyPrefix = record.keyPrefix
    device.keyHash = record.keyHash
    device.keyRotatedAt = null
    device.lastSeenAt = null
    device.lastSeenIp = null
    device.revokedAt = null
    device.createdAt = DateTime.utc()
    device.updatedAt = device.createdAt
    this.records.set(device.id, device)
    return device
  }

  async update(device: Device, patch: UpdateDeviceRecordDto): Promise<Device> {
    if (patch.name !== undefined) device.name = patch.name
    if (patch.kind !== undefined) device.kind = patch.kind
    if (patch.description !== undefined) device.description = patch.description
    return device
  }

  async rotateKey(device: Device, payload: RotateDeviceKeyRecordDto): Promise<Device> {
    device.keyPrefix = payload.keyPrefix
    device.keyHash = payload.keyHash
    device.keyRotatedAt = payload.keyRotatedAt
    return device
  }

  async revoke(device: Device, revokedAt: DateTime): Promise<Device> {
    device.status = 'revoked'
    device.revokedAt = revokedAt
    return device
  }

  async delete(device: Device): Promise<void> {
    this.records.delete(device.id)
  }
}

class InMemoryDeviceAuthSessionRepository {
  readonly sessions = new Map<string, DeviceAuthSession>()

  constructor(private readonly deviceRepo: InMemoryDeviceRepository) {}

  async create(input: CreateDeviceAuthSessionRecordDto): Promise<DeviceAuthSession> {
    const row = new DeviceAuthSession()
    row.id = input.id
    row.sessionToken = input.sessionToken
    row.pollTokenHash = input.pollTokenHash
    row.codeChallenge = input.codeChallenge
    row.suggestedName = input.suggestedName
    row.suggestedKind = input.suggestedKind
    row.clientName = input.clientName
    row.status = 'pending'
    row.approvedByUserId = null
    row.deviceId = null
    row.authorizationCodeHash = null
    row.encryptedDeviceKey = null
    row.exchangeAttempts = 0
    row.expiresAt = input.expiresAt
    row.codeExpiresAt = null
    row.approvedAt = null
    row.exchangedAt = null
    row.deniedAt = null
    row.createdAt = DateTime.utc()
    row.updatedAt = row.createdAt
    this.sessions.set(row.id, row)
    return row
  }

  async findBySessionToken(token: string): Promise<DeviceAuthSession | null> {
    for (const row of this.sessions.values()) {
      if (row.sessionToken === token) {
        if (row.deviceId) {
          const device = await this.deviceRepo.findById(row.deviceId)
          if (device) {
            row.device = device as unknown as DeviceAuthSession['device']
          }
        }
        return row
      }
    }
    return null
  }

  async findByPollTokenHash(pollTokenHash: string): Promise<DeviceAuthSession | null> {
    for (const row of this.sessions.values()) {
      if (row.pollTokenHash === pollTokenHash) {
        if (row.deviceId) {
          const device = await this.deviceRepo.findById(row.deviceId)
          if (device) {
            row.device = device as unknown as DeviceAuthSession['device']
          }
        }
        return row
      }
    }
    return null
  }

  async markApprovedIfPending(
    sessionId: string,
    payload: ApproveDeviceAuthSessionRecordDto
  ): Promise<boolean> {
    const row = this.sessions.get(sessionId)
    if (!row || row.status !== 'pending') return false
    row.status = 'approved'
    row.approvedByUserId = payload.approvedByUserId
    row.deviceId = payload.deviceId
    row.authorizationCodeHash = payload.authorizationCodeHash
    row.encryptedDeviceKey = payload.encryptedDeviceKey
    row.approvedAt = payload.approvedAt
    row.codeExpiresAt = payload.codeExpiresAt
    row.updatedAt = payload.approvedAt
    return true
  }

  async markDeniedIfPending(sessionId: string, deniedAt: DateTime): Promise<boolean> {
    const row = this.sessions.get(sessionId)
    if (!row || row.status !== 'pending') return false
    row.status = 'denied'
    row.deniedAt = deniedAt
    row.updatedAt = deniedAt
    return true
  }

  async consumeExchangeIfApproved(sessionId: string, exchangedAt: DateTime): Promise<boolean> {
    const row = this.sessions.get(sessionId)
    if (!row || row.status !== 'approved' || !row.encryptedDeviceKey) return false
    row.status = 'exchanged'
    row.encryptedDeviceKey = null
    row.exchangedAt = exchangedAt
    row.updatedAt = exchangedAt
    return true
  }

  async incrementExchangeAttempts(
    sessionId: string,
    nextAttempts: number,
    maxAttempts: number
  ): Promise<void> {
    const row = this.sessions.get(sessionId)
    if (!row) return
    row.exchangeAttempts = nextAttempts
    if (nextAttempts >= maxAttempts) {
      row.encryptedDeviceKey = null
    }
  }
}

function createHarness() {
  const deviceRepo = new InMemoryDeviceRepository()
  const orgRepo = {
    async findMembership() {
      return null
    },
  } as unknown as OrganizationRepository
  const keyGenerator = new DeviceKeyGenerator()
  const telemetryStore = {
    async deleteByDevice() {
      return { deletedTurns: 0, deletedRequests: 0 }
    },
  } as unknown as TelemetryStoreContract
  const deviceAuthService = new DeviceAuthService(
    deviceRepo as unknown as DeviceRepository,
    keyGenerator
  )
  const realtimeStore = new MemoryRealtimeTelemetryStore(new ModelPricingService(), {
    sweepIntervalMs: 0,
  })
  const deviceService = new DeviceService(
    deviceRepo as unknown as DeviceRepository,
    orgRepo,
    keyGenerator,
    telemetryStore,
    deviceAuthService,
    realtimeStore
  )
  const sessionRepo = new InMemoryDeviceAuthSessionRepository(deviceRepo)
  const service = new DeviceAuthSessionService(
    sessionRepo as unknown as DeviceAuthSessionRepository,
    deviceService,
    new FakeCipher()
  )
  return { deviceRepo, sessionRepo, service, keyGenerator }
}

test.group('DeviceAuthSessionService', () => {
  test('creates session, previews, approves with device creation, and exchanges PKCE code once', async ({
    assert,
  }) => {
    const { service, deviceRepo, sessionRepo, keyGenerator } = createHarness()
    const verifier = randomBytes(32).toString('base64url')
    const challenge = computePkceChallenge(verifier)

    const created = await service.createSession({
      suggestedName: 'dev-macbook',
      suggestedKind: 'mac',
      codeChallenge: challenge,
      clientName: 'toktaken-cli/0.1.0',
    })

    assert.isString(created.sessionToken)
    assert.isTrue(created.pollToken.startsWith(DEVICE_AUTH_POLL_TOKEN_PREFIX))
    assert.equal(created.pollIntervalMs, DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS)
    assert.include(created.authorizeUrl, `/authorize/device/${created.sessionToken}`)
    assert.notInclude(created.authorizeUrl, created.pollToken)

    const previewBefore = await service.previewSession(created.sessionToken)
    assert.equal(previewBefore.status, 'pending')
    assert.equal(previewBefore.suggestedName, 'dev-macbook')
    assert.equal(previewBefore.suggestedKind, 'mac')
    assert.notProperty(previewBefore, 'deviceKey')

    const approved = await service.approveSession(7, created.sessionToken, {
      name: 'My Work MacBook',
      kind: 'mac',
      description: 'Primary dev machine',
    })

    assert.isTrue(approved.deviceKey.startsWith(DEVICE_KEY_PREFIX))
    assert.isTrue(approved.authorizationCode.startsWith(DEVICE_AUTH_CODE_PREFIX))
    assert.equal(approved.device.name, 'My Work MacBook')
    assert.equal(deviceRepo.records.size, 1)

    const previewAfter = await service.previewSession(created.sessionToken)
    assert.equal(previewAfter.status, 'approved')
    assert.notProperty(previewAfter, 'deviceKey')

    // Exchanging with wrong code fails without immediately consuming session
    await assert.rejects(
      () =>
        service.exchangeCode({
          sessionToken: created.sessionToken,
          authorizationCode: 'tt_auth_wrong_code_value_12345',
          codeVerifier: verifier,
        }),
      DeviceAuthExchangeInvalidException
    )

    // Exchanging with wrong PKCE verifier fails
    await assert.rejects(
      () =>
        service.exchangeCode({
          sessionToken: created.sessionToken,
          authorizationCode: approved.authorizationCode,
          codeVerifier: randomBytes(32).toString('base64url'),
        }),
      DeviceAuthExchangeInvalidException
    )

    // Valid exchange returns the real persistent device key
    const exchanged = await service.exchangeCode({
      sessionToken: created.sessionToken,
      authorizationCode: approved.authorizationCode,
      codeVerifier: verifier,
    })

    assert.isTrue(exchanged.deviceKey.startsWith(DEVICE_KEY_PREFIX))
    assert.equal(exchanged.device.id, approved.device.id)
    const storedDevice = deviceRepo.records.get(exchanged.device.id)!
    assert.isTrue(keyGenerator.verifyKeyHash(exchanged.deviceKey, storedDevice.keyHash))

    // Encrypted key must be wiped after exchange and replay must be rejected
    const storedSession = await sessionRepo.findBySessionToken(created.sessionToken)
    assert.equal(storedSession?.status, 'exchanged')
    assert.isNull(storedSession?.encryptedDeviceKey)

    await assert.rejects(
      () =>
        service.exchangeCode({
          sessionToken: created.sessionToken,
          authorizationCode: approved.authorizationCode,
          codeVerifier: verifier,
        }),
      DeviceAuthSessionInvalidException
    )
  })

  test('supports denying a pending session and blocks subsequent approval or exchange', async ({
    assert,
  }) => {
    const { service } = createHarness()
    const verifier = randomBytes(32).toString('base64url')
    const created = await service.createSession({
      suggestedName: 'ci-runner',
      suggestedKind: 'vm',
      codeChallenge: computePkceChallenge(verifier),
    })

    const denied = await service.denySession(created.sessionToken)
    assert.equal(denied.status, 'denied')

    const preview = await service.previewSession(created.sessionToken)
    assert.equal(preview.status, 'denied')

    await assert.rejects(
      () =>
        service.approveSession(1, created.sessionToken, {
          name: 'ci-runner',
          kind: 'vm',
        }),
      DeviceAuthSessionInvalidException
    )
  })

  test('locks session after too many failed exchange attempts', async ({ assert }) => {
    const { service, sessionRepo } = createHarness()
    const verifier = randomBytes(32).toString('base64url')
    const created = await service.createSession({
      suggestedName: 'linux-box',
      suggestedKind: 'server',
      codeChallenge: computePkceChallenge(verifier),
    })

    const approved = await service.approveSession(3, created.sessionToken, {
      name: 'linux-box',
      kind: 'server',
    })

    for (let i = 0; i < 5; i += 1) {
      await assert.rejects(
        () =>
          service.exchangeCode({
            sessionToken: created.sessionToken,
            authorizationCode: 'tt_auth_bad_attempt_00000000',
            codeVerifier: verifier,
          }),
        DeviceAuthExchangeInvalidException
      )
    }

    const storedSession = await sessionRepo.findBySessionToken(created.sessionToken)
    assert.isNull(storedSession?.encryptedDeviceKey)

    await assert.rejects(
      () =>
        service.exchangeCode({
          sessionToken: created.sessionToken,
          authorizationCode: approved.authorizationCode,
          codeVerifier: verifier,
        }),
      DeviceAuthExchangeInvalidException
    )
  })

  test('polls session from pending -> approved once, wipes encrypted key, and returns exchanged on replay', async ({
    assert,
  }) => {
    const { service, deviceRepo, sessionRepo, keyGenerator } = createHarness()
    const verifier = randomBytes(32).toString('base64url')
    const created = await service.createSession({
      suggestedName: 'poll-laptop',
      suggestedKind: 'mac',
      codeChallenge: computePkceChallenge(verifier),
    })

    // Pending poll returns pollIntervalMs & expiresAt
    const pending = await service.pollSession({
      pollToken: created.pollToken,
      codeVerifier: verifier,
    })
    assert.equal(pending.status, 'pending')
    if (pending.status === 'pending') {
      assert.equal(pending.pollIntervalMs, DEVICE_AUTH_DEFAULT_POLL_INTERVAL_MS)
      assert.equal(pending.expiresAt, created.expiresAt)
    }

    // Approve in browser
    const approved = await service.approveSession(9, created.sessionToken, {
      name: 'Polled MacBook',
      kind: 'mac',
    })
    assert.isTrue(approved.deviceKey.startsWith(DEVICE_KEY_PREFIX))

    // First poll after approval atomically consumes session and returns deviceKey
    const polled = await service.pollSession({
      pollToken: created.pollToken,
      codeVerifier: verifier,
    })
    assert.equal(polled.status, 'approved')
    if (polled.status === 'approved') {
      assert.equal(polled.device.id, approved.device.id)
      assert.equal(polled.deviceKey, approved.deviceKey)
      const storedDevice = deviceRepo.records.get(polled.device.id)!
      assert.isTrue(keyGenerator.verifyKeyHash(polled.deviceKey, storedDevice.keyHash))
    }

    const storedSession = await sessionRepo.findBySessionToken(created.sessionToken)
    assert.equal(storedSession?.status, 'exchanged')
    assert.isNull(storedSession?.encryptedDeviceKey)

    // Subsequent poll returns exchanged without leaking key
    const replayed = await service.pollSession({
      pollToken: created.pollToken,
      codeVerifier: verifier,
    })
    assert.deepEqual(replayed, { status: 'exchanged' })
  })

  test('pollSession reports denied and expired states cleanly', async ({ assert }) => {
    const { service, sessionRepo } = createHarness()

    // Denied session
    const verifierDenied = randomBytes(32).toString('base64url')
    const deniedSession = await service.createSession({
      suggestedName: 'denied-box',
      suggestedKind: 'server',
      codeChallenge: computePkceChallenge(verifierDenied),
    })
    await service.denySession(deniedSession.sessionToken)
    const deniedPoll = await service.pollSession({
      pollToken: deniedSession.pollToken,
      codeVerifier: verifierDenied,
    })
    assert.deepEqual(deniedPoll, { status: 'denied' })

    // Expired pending session
    const verifierExpired = randomBytes(32).toString('base64url')
    const expiredSession = await service.createSession({
      suggestedName: 'expired-box',
      suggestedKind: 'server',
      codeChallenge: computePkceChallenge(verifierExpired),
    })
    const storedExpired = await sessionRepo.findBySessionToken(expiredSession.sessionToken)
    storedExpired!.expiresAt = DateTime.utc().minus({ minutes: 1 })
    const expiredPoll = await service.pollSession({
      pollToken: expiredSession.pollToken,
      codeVerifier: verifierExpired,
    })
    assert.deepEqual(expiredPoll, { status: 'expired' })

    // Expired approved session
    const verifierExpiredApproved = randomBytes(32).toString('base64url')
    const expiredApprovedSession = await service.createSession({
      suggestedName: 'expired-approved-box',
      suggestedKind: 'server',
      codeChallenge: computePkceChallenge(verifierExpiredApproved),
    })
    await service.approveSession(4, expiredApprovedSession.sessionToken, {
      name: 'expired-approved-box',
      kind: 'server',
    })
    const storedApproved = await sessionRepo.findBySessionToken(expiredApprovedSession.sessionToken)
    storedApproved!.codeExpiresAt = DateTime.utc().minus({ seconds: 5 })
    const expiredApprovedPoll = await service.pollSession({
      pollToken: expiredApprovedSession.pollToken,
      codeVerifier: verifierExpiredApproved,
    })
    assert.deepEqual(expiredApprovedPoll, { status: 'expired' })
  })

  test('pollSession rejects unknown pollToken with 404 and locks/wipes after 5 bad PKCE verifiers', async ({
    assert,
  }) => {
    const { service, sessionRepo } = createHarness()
    const verifier = randomBytes(32).toString('base64url')

    // Unknown pollToken -> 404
    let notFoundError: unknown
    try {
      await service.pollSession({
        pollToken: `${DEVICE_AUTH_POLL_TOKEN_PREFIX}does_not_exist_1234567890`,
        codeVerifier: verifier,
      })
    } catch (err) {
      notFoundError = err
    }
    assert.instanceOf(notFoundError, DeviceAuthSessionInvalidException)
    assert.equal((notFoundError as DeviceAuthSessionInvalidException).status, 404)

    const created = await service.createSession({
      suggestedName: 'brute-force-box',
      suggestedKind: 'server',
      codeChallenge: computePkceChallenge(verifier),
    })
    await service.approveSession(5, created.sessionToken, {
      name: 'brute-force-box',
      kind: 'server',
    })

    for (let i = 0; i < 5; i += 1) {
      let err: unknown
      try {
        await service.pollSession({
          pollToken: created.pollToken,
          codeVerifier: randomBytes(32).toString('base64url'),
        })
      } catch (caught) {
        err = caught
      }
      assert.instanceOf(err, DeviceAuthExchangeInvalidException)
      assert.equal((err as DeviceAuthExchangeInvalidException).status, i < 4 ? 400 : 429)
    }

    const storedSession = await sessionRepo.findBySessionToken(created.sessionToken)
    assert.equal(storedSession?.exchangeAttempts, 5)
    assert.isNull(storedSession?.encryptedDeviceKey)

    // Even valid verifier is now rejected with 429
    let lockedError: unknown
    try {
      await service.pollSession({
        pollToken: created.pollToken,
        codeVerifier: verifier,
      })
    } catch (caught) {
      lockedError = caught
    }
    assert.instanceOf(lockedError, DeviceAuthExchangeInvalidException)
    assert.equal((lockedError as DeviceAuthExchangeInvalidException).status, 429)
  })
})
