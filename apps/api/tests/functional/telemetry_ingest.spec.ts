import { randomUUID } from 'node:crypto'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import type { TelemetryTurnIngestInput } from '@toktaken/shared'
import User from '#models/user'
import DeviceService from '#services/device_service'

test.group('POST /api/v1/ingest/turns (PostgreSQL functional)', (group) => {
  let testUser: User
  let activeDeviceId: string
  let activeDeviceKey: string
  let revokedDeviceId: string
  let revokedDeviceKey: string

  group.setup(async () => {
    const uniqueSuffix = randomUUID().slice(0, 8)
    testUser = await User.create({
      displayName: `Telemetry Test User ${uniqueSuffix}`,
      email: `telemetry-${uniqueSuffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: null,
      personalSlug: `telemetry-${uniqueSuffix}`,
    })

    const deviceService = await app.container.make(DeviceService)

    const activeCreated = await deviceService.createDevice(testUser.id, {
      name: 'Functional Test Mac',
      kind: 'mac',
      os: 'macOS 15.2',
      hostname: 'test-mbp',
    })
    activeDeviceId = activeCreated.device.id
    activeDeviceKey = activeCreated.deviceKey

    const revokedCreated = await deviceService.createDevice(testUser.id, {
      name: 'Revoked Test Server',
      kind: 'server',
    })
    revokedDeviceId = revokedCreated.device.id
    revokedDeviceKey = revokedCreated.deviceKey
    await deviceService.revokeDevice(testUser.id, revokedDeviceId)
  })

  group.teardown(async () => {
    await db
      .from('telemetry_requests')
      .whereIn('device_id', [activeDeviceId, revokedDeviceId])
      .delete()
    await db
      .from('telemetry_turns')
      .whereIn('device_id', [activeDeviceId, revokedDeviceId])
      .delete()
    if (testUser) {
      await testUser.delete()
    }
  })

  test('ingests a multi-request turn with Anthropic TTL cache tiers and reasoningEffort, and is idempotent on retry', async ({
    client,
    assert,
  }) => {
    const sessionId = `sess-fn-${randomUUID().slice(0, 8)}`
    const turnId = `turn-fn-${randomUUID().slice(0, 8)}`

    const turnPayload: TelemetryTurnIngestInput = {
      sessionId,
      turnId,
      harness: 'claude-code',
      harnessVersion: '2.1.4',
      projectKey: 'toktaken-api',
      status: 'completed',
      startedAt: '2026-12-24T10:00:00.000Z',
      endedAt: '2026-12-24T10:00:12.500Z',
      durationMs: 12500,
      tags: { env: 'functional-test' },
      requests: [
        {
          requestId: 'req-main-1',
          sequence: 0,
          provider: 'anthropic',
          model: 'claude-sonnet-4-6',
          type: 'main',
          reasoningEffort: 'High',
          status: 'ok',
          stopReason: 'tool_use',
          streaming: true,
          startedAt: '2026-12-24T10:00:00.000Z',
          ttftMs: 380,
          durationMs: 5200,
          usage: {
            inputTokens: 1500,
            outputTokens: 900,
            cacheReadTokens: 12000,
            cacheWriteTiers: [
              { ttlSeconds: 300, tokens: 2000 },
              { ttlSeconds: 3600, tokens: 1000 },
            ],
            reasoningTokens: 400,
          },
          tags: { step: 'plan' },
        },
        {
          requestId: 'req-sub-2',
          sequence: 1,
          provider: 'anthropic',
          model: 'claude-haiku-4-5',
          type: 'subagent',
          subagentRole: 'explorer',
          reasoningEffort: 'low',
          status: 'ok',
          stopReason: 'end_turn',
          streaming: true,
          startedAt: '2026-12-24T10:00:05.500Z',
          ttftMs: 210,
          durationMs: 3100,
          usage: {
            inputTokens: 600,
            outputTokens: 350,
            cacheReadTokens: 4000,
            cacheWriteTiers: [{ ttlSeconds: 300, tokens: 500 }],
            reasoningTokens: 50,
          },
        },
        {
          requestId: 'req-compact-3',
          sequence: 2,
          provider: 'anthropic',
          model: 'claude-haiku-4-5',
          type: 'compact',
          reasoningEffort: 'NONE',
          status: 'ok',
          stopReason: 'end_turn',
          streaming: false,
          startedAt: '2026-12-24T10:00:09.000Z',
          ttftMs: null,
          durationMs: 1400,
          usage: {
            inputTokens: 400,
            outputTokens: 200,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            reasoningTokens: 0,
          },
        },
      ],
    }

    const firstResponse = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${activeDeviceKey}`)
      .json(turnPayload)

    firstResponse.assertStatus(201)
    firstResponse.assertBodyContains({
      data: {
        turnId,
        sessionId,
        deviceId: activeDeviceId,
        acceptedRequests: 3,
        duplicate: false,
        driver: 'postgres',
      },
    })

    // Verify exact persisted rows directly in PostgreSQL
    const turnRows = await db
      .from('telemetry_turns')
      .where('device_id', activeDeviceId)
      .where('session_id', sessionId)
      .where('turn_id', turnId)

    assert.lengthOf(turnRows, 1)
    const turnRow = turnRows[0]
    assert.equal(Number(turnRow.owner_user_id), testUser.id)
    assert.equal(turnRow.scope_type, 'personal')
    assert.equal(turnRow.scope_id, String(testUser.id))
    assert.equal(Number(turnRow.request_count), 3)
    assert.equal(Number(turnRow.error_request_count), 0)
    assert.equal(Number(turnRow.input_tokens), 2500)
    assert.equal(Number(turnRow.output_tokens), 1450)
    assert.equal(Number(turnRow.cache_read_tokens), 16000)
    assert.equal(Number(turnRow.cache_write_tokens), 3500)
    assert.equal(Number(turnRow.reasoning_tokens), 450)
    // 2500 + 16000 + 3500 + 1450 = 23450
    assert.equal(Number(turnRow.total_tokens), 23450)
    assert.deepEqual(turnRow.cache_write_by_ttl, { '300': 2500, '3600': 1000 })
    assert.deepEqual(turnRow.tags, { env: 'functional-test' })

    const requestRows = await db
      .from('telemetry_requests')
      .where('device_id', activeDeviceId)
      .where('session_id', sessionId)
      .where('turn_id', turnId)
      .orderBy('sequence', 'asc')

    assert.lengthOf(requestRows, 3)
    assert.equal(requestRows[0].request_id, 'req-main-1')
    assert.equal(requestRows[0].request_type, 'main')
    assert.equal(requestRows[0].reasoning_effort, 'high')
    assert.equal(Number(requestRows[0].ttft_ms), 380)
    assert.equal(Number(requestRows[0].duration_ms), 5200)
    assert.deepEqual(requestRows[0].cache_write_by_ttl, { '300': 2000, '3600': 1000 })

    assert.equal(requestRows[1].request_id, 'req-sub-2')
    assert.equal(requestRows[1].request_type, 'subagent')
    assert.equal(requestRows[1].subagent_role, 'explorer')
    assert.equal(requestRows[1].reasoning_effort, 'low')
    assert.deepEqual(requestRows[1].cache_write_by_ttl, { '300': 500 })

    assert.equal(requestRows[2].request_id, 'req-compact-3')
    assert.equal(requestRows[2].request_type, 'compact')
    assert.equal(requestRows[2].reasoning_effort, 'none')
    assert.isNull(requestRows[2].ttft_ms)
    assert.deepEqual(requestRows[2].cache_write_by_ttl, {})

    // Retry the exact same turn -> idempotent 200 duplicate: true
    const retryResponse = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${activeDeviceKey}`)
      .json(turnPayload)

    retryResponse.assertStatus(200)
    retryResponse.assertBodyContains({
      data: {
        turnId,
        sessionId,
        deviceId: activeDeviceId,
        acceptedRequests: 0,
        duplicate: true,
        driver: 'postgres',
      },
    })

    const turnCountAfterRetry = await db
      .from('telemetry_turns')
      .where('device_id', activeDeviceId)
      .where('session_id', sessionId)
      .where('turn_id', turnId)
      .count('* as total')
    const reqCountAfterRetry = await db
      .from('telemetry_requests')
      .where('device_id', activeDeviceId)
      .where('session_id', sessionId)
      .where('turn_id', turnId)
      .count('* as total')

    assert.equal(Number(turnCountAfterRetry[0].total), 1)
    assert.equal(Number(reqCountAfterRetry[0].total), 3)
  })

  test('rejects missing, invalid, and revoked device keys with 401 E_INVALID_DEVICE_KEY', async ({
    client,
  }) => {
    const minimalPayload: TelemetryTurnIngestInput = {
      sessionId: 'sess-unauth',
      turnId: 'turn-unauth',
      harness: 'claude-code',
      endedAt: '2026-12-24T10:00:00.000Z',
      durationMs: 1000,
      requests: [
        {
          model: 'claude-sonnet-4-6',
          type: 'main',
          durationMs: 1000,
          usage: { inputTokens: 10, outputTokens: 10 },
        },
      ],
    }

    const missingKey = await client.post('/api/v1/ingest/turns').json(minimalPayload)
    missingKey.assertStatus(401)
    missingKey.assertBodyContains({ error: { code: 'E_INVALID_DEVICE_KEY' } })

    const invalidKey = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', 'Bearer tt_dev_invalid_secret_key_0000000000000000000000')
      .json(minimalPayload)
    invalidKey.assertStatus(401)
    invalidKey.assertBodyContains({ error: { code: 'E_INVALID_DEVICE_KEY' } })

    const revokedKey = await client
      .post('/api/v1/ingest/turns')
      .header('X-TokTaken-Device-Key', revokedDeviceKey)
      .json(minimalPayload)
    revokedKey.assertStatus(401)
    revokedKey.assertBodyContains({ error: { code: 'E_INVALID_DEVICE_KEY' } })
  })

  test('rejects invalid token accounting payloads with 422 E_INVALID_TELEMETRY_PAYLOAD', async ({
    client,
  }) => {
    const overReasoning = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${activeDeviceKey}`)
      .json({
        sessionId: 'sess-invalid-1',
        turnId: 'turn-invalid-1',
        harness: 'claude-code',
        endedAt: '2026-12-24T10:00:00.000Z',
        durationMs: 500,
        requests: [
          {
            model: 'claude-sonnet-4-6',
            type: 'main',
            durationMs: 500,
            usage: {
              inputTokens: 100,
              outputTokens: 50,
              reasoningTokens: 75,
            },
          },
        ],
      })

    overReasoning.assertStatus(422)
    overReasoning.assertBodyContains({ error: { code: 'E_INVALID_TELEMETRY_PAYLOAD' } })

    const overTierSum = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${activeDeviceKey}`)
      .json({
        sessionId: 'sess-invalid-2',
        turnId: 'turn-invalid-2',
        harness: 'claude-code',
        endedAt: '2026-12-24T10:00:00.000Z',
        durationMs: 500,
        requests: [
          {
            model: 'claude-sonnet-4-6',
            type: 'main',
            durationMs: 500,
            usage: {
              inputTokens: 100,
              outputTokens: 50,
              cacheWriteTokens: 200,
              cacheWriteTiers: [
                { ttlSeconds: 300, tokens: 150 },
                { ttlSeconds: 3600, tokens: 100 },
              ],
            },
          },
        ],
      })

    overTierSum.assertStatus(422)
    overTierSum.assertBodyContains({ error: { code: 'E_INVALID_TELEMETRY_PAYLOAD' } })
  })
})
