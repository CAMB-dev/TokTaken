import { randomBytes, randomUUID } from 'node:crypto'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import {
  DEVICE_AUTH_CODE_PREFIX,
  type ApproveDeviceAuthSessionResponse,
  type CreateDeviceAuthSessionResponse,
  type DeviceAuthSessionPreviewResponse,
  type ExchangeDeviceAuthCodeResponse,
} from '@toktaken/shared'
import { DEVICE_KEY_PREFIX } from '#auth/device/device_key_generator'
import User from '#models/user'
import { computePkceChallenge } from '#services/device_auth_session_service'

function unwrapData<T>(body: unknown): T {
  return (body as { data: T }).data
}

test.group('Device Authorization OAuth2 Flow API (PostgreSQL functional)', (group) => {
  const suffix = randomUUID().slice(0, 8)
  const createdSessionTokens: string[] = []
  const createdDeviceIds: string[] = []
  let owner: User

  group.setup(async () => {
    owner = await User.create({
      displayName: `CLI Auth Owner ${suffix}`,
      email: `cli-auth-${suffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: null,
      personalSlug: `cli-auth-${suffix}`,
    })
  })

  group.teardown(async () => {
    if (createdSessionTokens.length > 0) {
      await db.from('device_auth_sessions').whereIn('session_token', createdSessionTokens).delete()
    }
    if (createdDeviceIds.length > 0) {
      await db.from('devices').whereIn('id', createdDeviceIds).delete()
    }
    if (owner) {
      await owner.delete()
    }
  })

  test('completes full CLI URL creation -> web approval -> code exchange -> device key ingest auth', async ({
    client,
    assert,
  }) => {
    const codeVerifier = randomBytes(32).toString('base64url')
    const codeChallenge = computePkceChallenge(codeVerifier)

    // 1. CLI requests authorization URL (public endpoint)
    const createRes = await client.post('/api/v1/device-auth/sessions').json({
      suggestedName: `workstation-${suffix}`,
      suggestedKind: 'mac',
      codeChallenge,
      clientName: 'toktaken-cli/0.1.0',
    })
    createRes.assertStatus(201)
    const session = unwrapData<CreateDeviceAuthSessionResponse>(createRes.body())
    createdSessionTokens.push(session.sessionToken)

    assert.include(session.authorizeUrl, `/authorize/device/${session.sessionToken}`)

    // 2. Public preview returns pending state + suggested defaults
    const previewRes = await client.get(`/api/v1/device-auth/sessions/${session.sessionToken}`)
    previewRes.assertStatus(200)
    const preview = unwrapData<DeviceAuthSessionPreviewResponse>(previewRes.body())
    assert.equal(preview.status, 'pending')
    assert.equal(preview.suggestedName, `workstation-${suffix}`)
    assert.equal(preview.suggestedKind, 'mac')

    // 3. Unauthenticated approval is blocked
    const unauthApprove = await client
      .post(`/api/v1/device-auth/sessions/${session.sessionToken}/approve`)
      .json({ name: `Laptop ${suffix}`, kind: 'mac' })
    unauthApprove.assertStatus(401)

    // 4. Logged-in user approves and creates device
    const approveRes = await client
      .post(`/api/v1/device-auth/sessions/${session.sessionToken}/approve`)
      .loginAs(owner)
      .json({
        name: `Laptop ${suffix}`,
        kind: 'mac',
        description: 'Authorized via CLI OAuth flow',
      })
    approveRes.assertStatus(200)
    const approved = unwrapData<ApproveDeviceAuthSessionResponse>(approveRes.body())
    createdDeviceIds.push(approved.device.id)

    assert.equal(approved.device.name, `Laptop ${suffix}`)
    assert.isTrue(approved.authorizationCode.startsWith(DEVICE_AUTH_CODE_PREFIX))

    // 5. CLI exchanges authorization code + PKCE verifier for real device key
    const exchangeRes = await client.post('/api/v1/device-auth/exchange').json({
      sessionToken: session.sessionToken,
      authorizationCode: approved.authorizationCode,
      codeVerifier,
    })
    exchangeRes.assertStatus(200)
    const exchanged = unwrapData<ExchangeDeviceAuthCodeResponse>(exchangeRes.body())
    assert.equal(exchanged.device.id, approved.device.id)
    assert.isTrue(exchanged.deviceKey.startsWith(DEVICE_KEY_PREFIX))

    // 6. Replay exchange is rejected (409)
    const replayRes = await client.post('/api/v1/device-auth/exchange').json({
      sessionToken: session.sessionToken,
      authorizationCode: approved.authorizationCode,
      codeVerifier,
    })
    replayRes.assertStatus(409)

    // 7. Returned device key works on /api/v1/ingest/turns (passes auth -> reaches validation 422)
    const ingestRes = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${exchanged.deviceKey}`)
      .json({} as never)
    ingestRes.assertStatus(422)
  })
})
