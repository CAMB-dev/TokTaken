import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const DEVICE_KEY_PREFIX = 'tt_dev_'
const DEVICE_KEY_PATTERN = /^tt_dev_[A-Za-z0-9_-]+$/
const MIN_DEVICE_KEY_LENGTH = 40
const MASKED_PREFIX_LENGTH = 15

export interface GeneratedDeviceKey {
  rawKey: string
  keyPrefix: string
  keyHash: string
}

/**
 * Cryptographic generator and verifier for TokTaken Device Keys.
 * Plaintext keys are never persisted; only their SHA-256 hex digest and safe
 * masked prefix are stored in the control plane.
 */
export default class DeviceKeyGenerator {
  generate(): GeneratedDeviceKey {
    const rawKey = `${DEVICE_KEY_PREFIX}${randomBytes(32).toString('base64url')}`
    const keyPrefix = rawKey.slice(0, MASKED_PREFIX_LENGTH)
    const keyHash = this.hashKey(rawKey)

    return {
      rawKey,
      keyPrefix,
      keyHash,
    }
  }

  hashKey(rawKey: string): string {
    return createHash('sha256').update(rawKey, 'utf8').digest('hex')
  }

  isValidKeyFormat(rawKey: string): boolean {
    return (
      typeof rawKey === 'string' &&
      rawKey.length >= MIN_DEVICE_KEY_LENGTH &&
      DEVICE_KEY_PATTERN.test(rawKey)
    )
  }

  verifyKeyHash(rawKey: string, expectedHash: string): boolean {
    if (!this.isValidKeyFormat(rawKey) || !expectedHash) {
      return false
    }

    const computedHash = this.hashKey(rawKey)
    const computedBuffer = Buffer.from(computedHash, 'utf8')
    const expectedBuffer = Buffer.from(expectedHash, 'utf8')

    if (computedBuffer.length !== expectedBuffer.length) {
      return false
    }

    return timingSafeEqual(computedBuffer, expectedBuffer)
  }
}
