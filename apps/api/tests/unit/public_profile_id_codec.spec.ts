import { test } from '@japa/runner'
import PublicProfileIdCodec, {
  PUBLIC_PROFILE_ID_LENGTH,
  PUBLIC_PROFILE_ID_PATTERN,
  PUBLIC_PROFILE_MAX_USER_ID,
} from '#services/public_profile_id_codec'

test.group('PublicProfileIdCodec (unit)', () => {
  const codec = new PublicProfileIdCodec('unit-test-secret-key-alpha-32bytes!')

  test('round-trips positive integer user IDs across small, medium, boundary, and large values', ({
    assert,
  }) => {
    const sampleIds = [
      1,
      2,
      3,
      4,
      10,
      42,
      100,
      999_999,
      0xfffff, // 2^20 - 1 (left/right half boundary)
      0x100000, // 2^20
      0x7fff_ffff, // max signed 32-bit int
      0xffff_ffff, // max unsigned 32-bit int
      123_456_789_012,
      PUBLIC_PROFILE_MAX_USER_ID - 1,
      PUBLIC_PROFILE_MAX_USER_ID,
    ]

    for (const id of sampleIds) {
      const encoded = codec.encode(id)
      assert.lengthOf(encoded, PUBLIC_PROFILE_ID_LENGTH)
      assert.match(encoded, PUBLIC_PROFILE_ID_PATTERN)
      assert.isTrue(codec.isValidFormat(encoded))
      assert.equal(codec.decode(encoded), id)
      // Case-insensitive URL safety
      assert.equal(codec.decode(encoded.toUpperCase()), id)
      assert.equal(codec.decode(`  ${encoded.toUpperCase()}  `), id)
    }
  })

  test('maps sequential IDs to unique, unrelated, non-sequential short strings', ({ assert }) => {
    const encodedSet = new Set<string>()
    const firstFour = [1, 2, 3, 4].map((id) => codec.encode(id))

    for (let id = 1; id <= 500; id++) {
      const shortId = codec.encode(id)
      assert.isFalse(encodedSet.has(shortId), `collision detected for id ${id}`)
      encodedSet.add(shortId)
      assert.equal(codec.decode(shortId), id)
    }

    // Sequential IDs should not share trivial common prefixes or lexicographical ordering
    assert.notEqual(firstFour[0]!.slice(0, 4), firstFour[1]!.slice(0, 4))
    assert.notEqual(firstFour[1]!.slice(0, 4), firstFour[2]!.slice(0, 4))
    assert.notEqual(firstFour[2]!.slice(0, 4), firstFour[3]!.slice(0, 4))
    assert.notInclude(firstFour[0]!, '0000')
  })

  test('is deterministic for the same key and produces different outputs for different keys', ({
    assert,
  }) => {
    const codecSameKey = new PublicProfileIdCodec('unit-test-secret-key-alpha-32bytes!')
    const codecOtherKey = new PublicProfileIdCodec('unit-test-secret-key-beta-99999999!')

    for (const id of [1, 42, 999_999, 987_654_321]) {
      const a1 = codec.encode(id)
      const a2 = codecSameKey.encode(id)
      const b = codecOtherKey.encode(id)

      assert.equal(a1, a2)
      assert.notEqual(a1, b)
      assert.notEqual(codecOtherKey.decode(a1), id)
    }
  })

  test('rejects invalid strings, tampered lengths, excluded chars, and non-positive or out-of-range IDs', ({
    assert,
  }) => {
    const invalidInputs = [
      '',
      '   ',
      'mohan',
      '1',
      '1234567', // too short (7)
      '123456789', // too long (9)
      'pub-user-1234',
      'abcd123i', // 'i' excluded from Crockford Base32
      'abcd123l', // 'l' excluded
      'abcd123o', // 'o' excluded
      'abcd123u', // 'u' excluded
      'abcd-123', // symbol
      'abcd_123', // underscore
      'abcd 123', // inner space
    ]

    for (const bad of invalidInputs) {
      assert.isNull(codec.decode(bad), `expected null for "${bad}"`)
      assert.isFalse(codec.isValidFormat(bad))
    }

    assert.isNull(codec.decode(null as unknown as string))
    assert.isNull(codec.decode(undefined as unknown as string))

    assert.throws(() => codec.encode(0), RangeError)
    assert.throws(() => codec.encode(-1), RangeError)
    assert.throws(() => codec.encode(-42), RangeError)
    assert.throws(() => codec.encode(1.5), RangeError)
    assert.throws(() => codec.encode(Number.NaN), RangeError)
    assert.throws(() => codec.encode(Number.POSITIVE_INFINITY), RangeError)
    assert.throws(() => codec.encode(PUBLIC_PROFILE_MAX_USER_ID + 1), RangeError)

    assert.throws(() => new PublicProfileIdCodec(''), Error)
    assert.throws(() => new PublicProfileIdCodec('   '), Error)
  })
})
