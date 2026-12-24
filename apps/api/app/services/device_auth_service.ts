import { inject } from '@adonisjs/core'
import type { DeviceKind } from '@toktaken/shared'
import DeviceKeyGenerator from '#auth/device/device_key_generator'
import type { AuthenticatedDeviceContext } from '#dtos/device_dto'
import { InvalidDeviceKeyException } from '#exceptions/device_exception'
import DeviceRepository from '#repositories/device_repository'

const BEARER_HEADER_PATTERN = /^Bearer\s+(.+)$/i
const VALID_DEVICE_KINDS: ReadonlySet<DeviceKind> = new Set([
  'desktop',
  'mac',
  'server',
  'vm',
  'other',
])

@inject()
export default class DeviceAuthService {
  constructor(
    private readonly deviceRepository: DeviceRepository,
    private readonly keyGenerator: DeviceKeyGenerator
  ) {}

  extractKeyFromHeaders(
    authorizationHeader?: string | null,
    deviceKeyHeader?: string | null
  ): string | null {
    if (authorizationHeader) {
      const match = BEARER_HEADER_PATTERN.exec(authorizationHeader.trim())
      const bearerToken = match?.[1]?.trim()
      if (bearerToken) {
        return bearerToken
      }
    }

    const directKey = deviceKeyHeader?.trim()
    return directKey && directKey.length > 0 ? directKey : null
  }

  async authenticate(
    rawKey: string | null | undefined,
    clientIp?: string | null
  ): Promise<AuthenticatedDeviceContext> {
    const normalizedKey = rawKey?.trim()
    if (!normalizedKey || !this.keyGenerator.isValidKeyFormat(normalizedKey)) {
      throw new InvalidDeviceKeyException()
    }

    const keyHash = this.keyGenerator.hashKey(normalizedKey)
    const device = await this.deviceRepository.findByKeyHash(keyHash)

    if (!device || !this.keyGenerator.verifyKeyHash(normalizedKey, device.keyHash)) {
      throw new InvalidDeviceKeyException()
    }

    if (device.status !== 'active' || device.revokedAt !== null) {
      throw new InvalidDeviceKeyException('Device key has been revoked.')
    }

    try {
      await this.deviceRepository.touchLastSeen(device.id, clientIp ?? null)
    } catch {
      // Best-effort heartbeat timestamp update should not block device authentication.
    }

    const organizationId = device.organizationId ?? null
    const scopeType = organizationId === null ? 'personal' : 'organization'
    const scopeId = organizationId === null ? String(device.ownerUserId) : String(organizationId)

    return {
      deviceId: device.id,
      ownerUserId: device.ownerUserId,
      organizationId,
      scopeType,
      scopeId,
      name: device.name,
      kind: VALID_DEVICE_KINDS.has(device.kind as DeviceKind)
        ? (device.kind as DeviceKind)
        : 'other',
    }
  }
}
