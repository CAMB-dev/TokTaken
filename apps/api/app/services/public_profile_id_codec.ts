import { createHmac } from 'node:crypto'
import env from '#start/env'

/**
 * Lowercase Crockford Base32 alphabet (32 URL-safe characters, 5 bits per symbol).
 * Excludes ambiguous characters (`i`, `l`, `o`, `u`), keeping URLs case-insensitive
 * safe, compact for QR codes, and free of accidental profanity.
 */
export const PUBLIC_PROFILE_ID_ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'

/**
 * Fixed encoded length: 8 Crockford Base32 characters × 5 bits = 40-bit bijective space.
 */
export const PUBLIC_PROFILE_ID_LENGTH = 8

/**
 * Exact lowercase validation pattern for an encoded public profile short ID.
 */
export const PUBLIC_PROFILE_ID_PATTERN = /^[0-9a-hjkmnp-tv-z]{8}$/

/**
 * Maximum supported positive integer user ID (`2^40 - 1 = 1,099,511,627,775`).
 */
export const PUBLIC_PROFILE_MAX_USER_ID = 0xff_ffff_ffff

const DOMAIN_SEPARATOR = 'toktaken:public-profile-id:v1'
const FEISTEL_ROUNDS = 4
const HALF_BITS = 20n
const HALF_MASK = 0xfffff
const HALF_MASK_BIG = 0xfffffn

const CHAR_TO_VALUE = new Map<string, number>(
  Array.from(PUBLIC_PROFILE_ID_ALPHABET).map((char, index) => [char, index])
)

/**
 * Symmetric-keyed reversible short ID codec for public profile URLs (`/u/:id`).
 *
 * Uses a 4-round balanced Feistel network (Luby–Rackoff strong pseudorandom
 * permutation) with HMAC-SHA256 keyed from `APP_KEY` + domain separation over a
 * 40-bit unsigned integer space, serialized as an 8-character lowercase Crockford
 * Base32 string.
 *
 * Properties:
 * - Strictly bijective for all positive integer user IDs in `[1, 2^40 - 1]`.
 * - Sequential user IDs (`1, 2, 3, ...`) map to unrelated, non-sequential short IDs.
 * - Never exposes usernames, emails, or sequential primary keys in public URLs.
 * - Deterministic for a given key; requires no database lookup column.
 */
export default class PublicProfileIdCodec {
  private readonly derivedKey: Buffer

  constructor(secret: string = env.get('APP_KEY').release()) {
    if (typeof secret !== 'string' || secret.trim().length === 0) {
      throw new Error('PublicProfileIdCodec requires a non-empty secret key.')
    }

    this.derivedKey = createHmac('sha256', secret).update(DOMAIN_SEPARATOR).digest()
  }

  /**
   * Encodes a positive integer user ID into an 8-character lowercase short ID.
   */
  encode(userId: number): string {
    if (!Number.isSafeInteger(userId) || userId < 1 || userId > PUBLIC_PROFILE_MAX_USER_ID) {
      throw new RangeError(
        `Public profile userId must be an integer between 1 and ${PUBLIC_PROFILE_MAX_USER_ID}, received ${userId}.`
      )
    }

    const plain = BigInt(userId)
    let left = Number((plain >> HALF_BITS) & HALF_MASK_BIG)
    let right = Number(plain & HALF_MASK_BIG)

    for (let round = 0; round < FEISTEL_ROUNDS; round++) {
      const nextLeft = right
      const nextRight = (left ^ this.roundFunction(round, right)) & HALF_MASK
      left = nextLeft
      right = nextRight
    }

    const cipher = (BigInt(left) << HALF_BITS) | BigInt(right)
    return this.encodeBase32(cipher)
  }

  /**
   * Decodes an 8-character short ID back into its positive integer user ID,
   * or returns `null` if the input is malformed, out-of-range, or invalid.
   */
  decode(shortId: string): number | null {
    if (typeof shortId !== 'string') {
      return null
    }

    const normalized = shortId.trim().toLowerCase()
    if (normalized.length !== PUBLIC_PROFILE_ID_LENGTH) {
      return null
    }

    const cipher = this.decodeBase32(normalized)
    if (cipher === null) {
      return null
    }

    let left = Number((cipher >> HALF_BITS) & HALF_MASK_BIG)
    let right = Number(cipher & HALF_MASK_BIG)

    for (let round = FEISTEL_ROUNDS - 1; round >= 0; round--) {
      const prevRight = left
      const prevLeft = (right ^ this.roundFunction(round, prevRight)) & HALF_MASK
      left = prevLeft
      right = prevRight
    }

    const userId = Number((BigInt(left) << HALF_BITS) | BigInt(right))
    if (!Number.isSafeInteger(userId) || userId < 1 || userId > PUBLIC_PROFILE_MAX_USER_ID) {
      return null
    }

    return userId
  }

  /**
   * Checks whether a candidate string matches the 8-character encoded short ID format.
   */
  isValidFormat(shortId: string): boolean {
    return (
      typeof shortId === 'string' && PUBLIC_PROFILE_ID_PATTERN.test(shortId.trim().toLowerCase())
    )
  }

  private roundFunction(round: number, half: number): number {
    const input = Buffer.from([
      round & 0xff,
      (half >>> 16) & 0xff,
      (half >>> 8) & 0xff,
      half & 0xff,
    ])
    const digest = createHmac('sha256', this.derivedKey).update(input).digest()
    return ((digest[0]! << 16) | (digest[1]! << 8) | digest[2]!) & HALF_MASK
  }

  private encodeBase32(value: bigint): string {
    let encoded = ''
    for (let index = PUBLIC_PROFILE_ID_LENGTH - 1; index >= 0; index--) {
      const symbolIndex = Number((value >> BigInt(index * 5)) & 0x1fn)
      encoded += PUBLIC_PROFILE_ID_ALPHABET[symbolIndex]!
    }
    return encoded
  }

  private decodeBase32(normalized: string): bigint | null {
    let value = 0n
    for (let index = 0; index < PUBLIC_PROFILE_ID_LENGTH; index++) {
      const digit = CHAR_TO_VALUE.get(normalized[index]!)
      if (digit === undefined) {
        return null
      }
      value = (value << 5n) | BigInt(digit)
    }
    return value
  }
}
