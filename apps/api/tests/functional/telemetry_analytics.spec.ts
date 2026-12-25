import { randomUUID } from 'node:crypto'
import app from '@adonisjs/core/services/app'
import db from '@adonisjs/lucid/services/db'
import { test } from '@japa/runner'
import type {
  OrganizationAnalyticsDashboardResponse,
  PersonalAnalyticsDashboardResponse,
  TelemetryTurnIngestInput,
} from '@toktaken/shared'
import Device from '#models/device'
import Organization from '#models/organization'
import OrganizationMember from '#models/organization_member'
import User from '#models/user'
import DeviceService from '#services/device_service'
import OrganizationService from '#services/organization_service'
import PersonalTelemetrySeeder from '../../database/seeders/personal_telemetry_seeder.js'

function unwrapData<T>(body: unknown): T {
  return (body as { data: T }).data
}

test.group('GET /api/v1/analytics/personal (PostgreSQL functional)', (group) => {
  const suffix = randomUUID().slice(0, 8)
  let userA: User
  let userB: User
  let deviceA1Id: string
  let deviceA1Key: string
  let deviceA2Id: string
  let deviceA2Key: string
  let deviceB1Id: string
  let deviceB1Key: string

  group.setup(async () => {
    userA = await User.create({
      displayName: `Analytics User A ${suffix}`,
      email: `analytics-a-${suffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: null,
      personalSlug: `analytics-a-${suffix}`,
    })

    userB = await User.create({
      displayName: `Analytics User B ${suffix}`,
      email: `analytics-b-${suffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: null,
      personalSlug: `analytics-b-${suffix}`,
    })

    const deviceService = await app.container.make(DeviceService)

    const dA1 = await deviceService.createDevice(userA.id, {
      name: 'Alpha MacBook',
      kind: 'mac',
      os: 'macOS 15.2',
      hostname: 'alpha-mbp',
    })
    deviceA1Id = dA1.device.id
    deviceA1Key = dA1.deviceKey

    const dA2 = await deviceService.createDevice(userA.id, {
      name: 'Beta GPU Server',
      kind: 'server',
      os: 'Ubuntu 24.04',
      hostname: 'beta-gpu',
    })
    deviceA2Id = dA2.device.id
    deviceA2Key = dA2.deviceKey

    const dB1 = await deviceService.createDevice(userB.id, {
      name: 'User B Machine',
      kind: 'desktop',
    })
    deviceB1Id = dB1.device.id
    deviceB1Key = dB1.deviceKey
  })

  group.teardown(async () => {
    const deviceIds = [deviceA1Id, deviceA2Id, deviceB1Id].filter(Boolean)
    if (deviceIds.length > 0) {
      await db.from('telemetry_requests').whereIn('device_id', deviceIds).delete()
      await db.from('telemetry_turns').whereIn('device_id', deviceIds).delete()
    }
    if (userA) {
      await userA.delete()
    }
    if (userB) {
      await userB.delete()
    }
  })

  test('rejects unauthenticated requests with 401 and returns zero-filled empty dashboard for new user', async ({
    client,
    assert,
  }) => {
    const unauthRes = await client.get('/api/v1/analytics/personal')
    unauthRes.assertStatus(401)

    const emptyRes = await client
      .get('/api/v1/analytics/personal')
      .qs({ range: '24h' })
      .loginAs(userA)
    emptyRes.assertStatus(200)

    const body = unwrapData<PersonalAnalyticsDashboardResponse>(emptyRes.body())
    assert.equal(body.range, '24h')
    assert.equal(body.bucket, '1h')
    assert.lengthOf(body.timeSeries, 24)
    assert.isTrue(
      body.timeSeries.every((point) => point.totalTokens === 0 && point.eventCount === 0)
    )

    assert.equal(body.summary.requestCount, 0)
    assert.equal(body.summary.turnCount, 0)
    assert.equal(body.summary.totalTokens, 0)
    assert.equal(body.summary.cacheHitRate, 0)
    assert.equal(body.summary.reasoningShare, 0)
    assert.equal(body.summary.errorRate, 0)
    assert.isNull(body.summary.avgLatencyMs)
    assert.isNull(body.summary.avgTtftMs)
    assert.isNull(body.summary.avgTurnDurationMs)

    assert.lengthOf(body.breakdowns.models, 0)
    assert.lengthOf(body.breakdowns.requestTypes, 0)
    assert.lengthOf(body.breakdowns.harnesses, 0)
    assert.lengthOf(body.breakdowns.devices, 0)
    assert.lengthOf(body.breakdowns.reasoningEfforts, 0)
    assert.lengthOf(body.recentTurns, 0)
    assert.lengthOf(body.filterOptions.devices, 0)
  })

  test('computes exact KPIs, TTL tiers, breakdowns, recent turns, filters, and enforces strict user isolation', async ({
    client,
    assert,
  }) => {
    const nowMs = Date.now()
    const t1Start = new Date(nowMs - 2 * 60 * 60 * 1000).toISOString()
    const t1End = new Date(nowMs - 2 * 60 * 60 * 1000 + 8000).toISOString()
    const t2Start = new Date(nowMs - 30 * 60 * 1000).toISOString()
    const t2End = new Date(nowMs - 30 * 60 * 1000 + 4000).toISOString()

    // Turn 1 on User A Device 1 (claude-code): 2 requests (main ok + subagent error)
    const turnA1: TelemetryTurnIngestInput = {
      sessionId: `sess-a1-${suffix}`,
      turnId: `turn-a1-${suffix}`,
      harness: 'claude-code',
      harnessVersion: '2.1.4',
      projectKey: 'toktaken',
      status: 'completed',
      startedAt: t1Start,
      endedAt: t1End,
      durationMs: 8000,
      requests: [
        {
          requestId: 'req-a1-main',
          sequence: 0,
          provider: 'anthropic',
          model: 'claude-sonnet-4-6',
          type: 'main',
          reasoningEffort: 'high',
          status: 'ok',
          startedAt: t1Start,
          ttftMs: 400,
          durationMs: 5000,
          usage: {
            inputTokens: 1000,
            outputTokens: 1000,
            cacheReadTokens: 9000,
            cacheWriteTiers: [
              { ttlSeconds: 300, tokens: 2000 },
              { ttlSeconds: 3600, tokens: 1000 },
            ],
            reasoningTokens: 400,
          },
        },
        {
          requestId: 'req-a1-sub',
          sequence: 1,
          provider: 'anthropic',
          model: 'claude-opus-4-6',
          type: 'subagent',
          subagentRole: 'researcher',
          reasoningEffort: 'medium',
          status: 'error',
          errorCode: 'rate_limit',
          httpStatus: 429,
          startedAt: new Date(Date.parse(t1Start) + 5000).toISOString(),
          ttftMs: 600,
          durationMs: 3000,
          usage: {
            inputTokens: 500,
            outputTokens: 200,
            cacheReadTokens: 1000,
            cacheWriteTiers: [{ ttlSeconds: 300, tokens: 500 }],
            reasoningTokens: 100,
          },
        },
      ],
    }

    // Turn 2 on User A Device 2 (antigravity): 1 compact request
    const turnA2: TelemetryTurnIngestInput = {
      sessionId: `sess-a2-${suffix}`,
      turnId: `turn-a2-${suffix}`,
      harness: 'antigravity',
      harnessVersion: '1.8.2',
      projectKey: 'agent-runtime',
      status: 'completed',
      startedAt: t2Start,
      endedAt: t2End,
      durationMs: 4000,
      requests: [
        {
          requestId: 'req-a2-compact',
          sequence: 0,
          provider: 'google',
          model: 'gemini-4-neon',
          type: 'compact',
          status: 'ok',
          startedAt: t2Start,
          ttftMs: 200,
          durationMs: 1000,
          usage: {
            inputTokens: 500,
            outputTokens: 300,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            reasoningTokens: 0,
          },
        },
      ],
    }

    // Turn 3 on User B Device 1 (must NEVER appear in User A's analytics!)
    const turnB1: TelemetryTurnIngestInput = {
      sessionId: `sess-b1-${suffix}`,
      turnId: `turn-b1-${suffix}`,
      harness: 'codex',
      projectKey: 'secret-other-user',
      status: 'completed',
      startedAt: t2Start,
      endedAt: t2End,
      durationMs: 9999,
      requests: [
        {
          requestId: 'req-b1-main',
          sequence: 0,
          provider: 'openai',
          model: 'gpt-5.2-codex',
          type: 'main',
          reasoningEffort: 'xhigh',
          status: 'ok',
          startedAt: t2Start,
          ttftMs: 900,
          durationMs: 9999,
          usage: {
            inputTokens: 50000,
            outputTokens: 20000,
            cacheReadTokens: 100000,
            cacheWriteTiers: [{ ttlSeconds: 300, tokens: 30000 }],
            reasoningTokens: 10000,
          },
        },
      ],
    }

    const ingestA1 = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${deviceA1Key}`)
      .json(turnA1)
    ingestA1.assertStatus(201)

    const ingestA2 = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${deviceA2Key}`)
      .json(turnA2)
    ingestA2.assertStatus(201)

    const ingestB1 = await client
      .post('/api/v1/ingest/turns')
      .header('Authorization', `Bearer ${deviceB1Key}`)
      .json(turnB1)
    ingestB1.assertStatus(201)

    // 1. Unfiltered personal dashboard for User A (range=7d -> default bucket=6h, 28 buckets)
    const fullRes = await client.get('/api/v1/analytics/personal').loginAs(userA)
    fullRes.assertStatus(200)
    const dashboard = unwrapData<PersonalAnalyticsDashboardResponse>(fullRes.body())

    assert.equal(dashboard.range, '7d')
    assert.equal(dashboard.bucket, '6h')
    assert.lengthOf(dashboard.timeSeries, 28)

    // Exact totals for User A (strictly isolated from User B's 200,000 tokens!)
    // input: 1000 + 500 + 500 = 2000
    // output: 1000 + 200 + 300 = 1500
    // cacheRead: 9000 + 1000 + 0 = 10000
    // cacheWrite: 3000 + 500 + 0 = 3500 (300s: 2500, 3600s: 1000)
    // reasoning: 400 + 100 + 0 = 500
    // total: 2000 + 1500 + 10000 + 3500 = 17000
    assert.equal(dashboard.summary.requestCount, 3)
    assert.equal(dashboard.summary.turnCount, 2)
    assert.equal(dashboard.summary.errorCount, 1)
    assert.equal(dashboard.summary.inputTokens, 2000)
    assert.equal(dashboard.summary.outputTokens, 1500)
    assert.equal(dashboard.summary.cacheReadTokens, 10000)
    assert.equal(dashboard.summary.cacheWriteTokens, 3500)
    assert.deepEqual(dashboard.summary.cacheWriteByTtl, { '300': 2500, '3600': 1000 })
    assert.equal(dashboard.summary.reasoningTokens, 500)
    assert.equal(dashboard.summary.totalTokens, 17000)
    assert.equal(dashboard.summary.avgLatencyMs, 3000) // (5000 + 3000 + 1000) / 3
    assert.equal(dashboard.summary.avgTtftMs, 400) // (400 + 600 + 200) / 3
    assert.equal(dashboard.summary.avgTurnDurationMs, 6000) // (8000 + 4000) / 2
    assert.closeTo(dashboard.summary.cacheHitRate, 10000 / 12000, 1e-6)
    assert.closeTo(dashboard.summary.reasoningShare, 500 / 1500, 1e-6)
    assert.closeTo(dashboard.summary.errorRate, 1 / 3, 1e-6)

    // Sum of timeSeries buckets matches summary totalTokens
    const seriesTotalTokens = dashboard.timeSeries.reduce((sum, pt) => sum + pt.totalTokens, 0)
    assert.equal(seriesTotalTokens, 17000)

    // Breakdowns: models ordered by totalTokens DESC
    assert.deepEqual(
      dashboard.breakdowns.models.map((item) => item.key),
      ['claude-sonnet-4-6', 'claude-opus-4-6', 'gemini-4-neon']
    )
    assert.deepEqual(dashboard.breakdowns.models[0]?.cacheWriteByTtl, { '300': 2000, '3600': 1000 })

    // Breakdowns: devices enriched with device.name
    assert.equal(dashboard.breakdowns.devices[0]?.key, deviceA1Id)
    assert.equal(dashboard.breakdowns.devices[0]?.label, 'Alpha MacBook')
    assert.equal(dashboard.breakdowns.devices[1]?.key, deviceA2Id)
    assert.equal(dashboard.breakdowns.devices[1]?.label, 'Beta GPU Server')

    // Breakdowns: requestTypes, harnesses, reasoningEfforts
    assert.includeMembers(
      dashboard.breakdowns.requestTypes.map((item) => item.key),
      ['main', 'subagent', 'compact']
    )
    assert.includeMembers(
      dashboard.breakdowns.harnesses.map((item) => item.key),
      ['claude-code', 'antigravity']
    )
    assert.includeMembers(
      dashboard.breakdowns.reasoningEfforts.map((item) => item.key),
      ['high', 'medium', 'none']
    )

    // Recent turns ordered by endedAt DESC with enriched deviceName, deviceKind & models
    assert.lengthOf(dashboard.recentTurns, 2)
    assert.equal(dashboard.recentTurns[0]?.turnId, turnA2.turnId)
    assert.equal(dashboard.recentTurns[0]?.deviceName, 'Beta GPU Server')
    assert.equal(dashboard.recentTurns[0]?.deviceKind, 'server')
    assert.deepEqual(dashboard.recentTurns[0]?.models, ['gemini-4-neon'])

    assert.equal(dashboard.recentTurns[1]?.turnId, turnA1.turnId)
    assert.equal(dashboard.recentTurns[1]?.deviceName, 'Alpha MacBook')
    assert.equal(dashboard.recentTurns[1]?.deviceKind, 'mac')
    assert.deepEqual(dashboard.recentTurns[1]?.models, ['claude-opus-4-6', 'claude-sonnet-4-6'])

    // Filter options exclude User B's values
    assert.deepEqual(dashboard.filterOptions.models, [
      'claude-opus-4-6',
      'claude-sonnet-4-6',
      'gemini-4-neon',
    ])
    assert.deepEqual(dashboard.filterOptions.harnesses, ['antigravity', 'claude-code'])
    assert.deepEqual(
      dashboard.filterOptions.devices.map((d) => ({ id: d.id, name: d.name, kind: d.kind })),
      [
        { id: deviceA1Id, name: 'Alpha MacBook', kind: 'mac' },
        { id: deviceA2Id, name: 'Beta GPU Server', kind: 'server' },
      ]
    )

    // 2. Filtering by model narrows summary/timeSeries/recentTurns while preserving filterOptions
    const byModelRes = await client
      .get('/api/v1/analytics/personal')
      .qs({ range: '24h', model: 'claude-opus-4-6' })
      .loginAs(userA)
    byModelRes.assertStatus(200)
    const byModel = unwrapData<PersonalAnalyticsDashboardResponse>(byModelRes.body())

    assert.equal(byModel.summary.requestCount, 1)
    assert.equal(byModel.summary.turnCount, 1)
    assert.equal(byModel.summary.errorCount, 1)
    assert.equal(byModel.summary.totalTokens, 2200)
    assert.equal(byModel.summary.avgTurnDurationMs, 8000)
    assert.lengthOf(byModel.recentTurns, 1)
    assert.equal(byModel.recentTurns[0]?.turnId, turnA1.turnId)
    // filterOptions remain full base-scope options so dropdowns don't lose choices
    assert.lengthOf(byModel.filterOptions.models, 3)
    assert.lengthOf(byModel.filterOptions.devices, 2)

    // 3. Filtering by deviceId + harness + requestType
    const byDeviceRes = await client
      .get('/api/v1/analytics/personal')
      .qs({
        range: '24h',
        deviceId: deviceA2Id,
        harness: 'antigravity',
        requestType: 'compact',
      })
      .loginAs(userA)
    byDeviceRes.assertStatus(200)
    const byDevice = unwrapData<PersonalAnalyticsDashboardResponse>(byDeviceRes.body())

    assert.equal(byDevice.summary.requestCount, 1)
    assert.equal(byDevice.summary.turnCount, 1)
    assert.equal(byDevice.summary.totalTokens, 800)
    assert.equal(byDevice.summary.errorCount, 0)
    assert.lengthOf(byDevice.recentTurns, 1)
    assert.equal(byDevice.recentTurns[0]?.turnId, turnA2.turnId)

    // 4. User B sees ONLY User B's telemetry
    const userBRes = await client
      .get('/api/v1/analytics/personal')
      .qs({ range: '24h' })
      .loginAs(userB)
    userBRes.assertStatus(200)
    const userBDashboard = unwrapData<PersonalAnalyticsDashboardResponse>(userBRes.body())

    assert.equal(userBDashboard.summary.requestCount, 1)
    assert.equal(userBDashboard.summary.turnCount, 1)
    assert.equal(userBDashboard.summary.totalTokens, 200000)
    assert.deepEqual(userBDashboard.filterOptions.models, ['gpt-5.2-codex'])
  })

  test('PersonalTelemetrySeeder seeds realistic 30-day data and is idempotent on re-run', async ({
    client,
    assert,
  }) => {
    const seedUser = await User.create({
      displayName: `Seeder User ${suffix}`,
      email: `seeder-${suffix}@toktaken.test`,
      phoneNumber: null,
      avatarUrl: null,
      personalSlug: `seeder-${suffix}`,
    })

    const prevSeedUserId = process.env.SEED_USER_ID
    process.env.SEED_USER_ID = String(seedUser.id)

    try {
      const seeder = new PersonalTelemetrySeeder(db.connection())
      await seeder.run()

      const firstDevices = await Device.query()
        .where('ownerUserId', seedUser.id)
        .whereNull('organizationId')
      assert.lengthOf(firstDevices, 3)
      assert.isTrue(firstDevices.every((device) => device.lastSeenAt !== null))

      const firstTurnCountRow = await db
        .from('telemetry_turns')
        .where('scope_type', 'personal')
        .where('scope_id', String(seedUser.id))
        .count('* as total')
        .first()
      const firstTurnCount = Number(firstTurnCountRow?.total ?? 0)
      assert.equal(firstTurnCount, 200)

      // Re-run seeder -> MUST create zero duplicate devices or turns
      await seeder.run()

      const secondDevices = await Device.query()
        .where('ownerUserId', seedUser.id)
        .whereNull('organizationId')
      assert.lengthOf(secondDevices, 3)

      const secondTurnCountRow = await db
        .from('telemetry_turns')
        .where('scope_type', 'personal')
        .where('scope_id', String(seedUser.id))
        .count('* as total')
        .first()
      assert.equal(Number(secondTurnCountRow?.total ?? 0), 200)

      // Query seeded user's 30d personal analytics dashboard
      const res = await client
        .get('/api/v1/analytics/personal')
        .qs({ range: '30d' })
        .loginAs(seedUser)
      res.assertStatus(200)
      const dashboard = unwrapData<PersonalAnalyticsDashboardResponse>(res.body())

      assert.equal(dashboard.range, '30d')
      assert.equal(dashboard.bucket, '1d')
      assert.lengthOf(dashboard.timeSeries, 30)
      assert.isAbove(dashboard.summary.turnCount, 180)
      assert.isAbove(dashboard.summary.requestCount, 300)
      assert.isAbove(dashboard.summary.cacheHitRate, 0.5)
      assert.isAbove(dashboard.summary.reasoningShare, 0.1)
      assert.isBelow(dashboard.summary.reasoningShare, 1)
      assert.lengthOf(dashboard.breakdowns.devices, 3)
      assert.lengthOf(dashboard.recentTurns, 20)
      assert.isAbove(Object.keys(dashboard.summary.cacheWriteByTtl ?? {}).length, 0)
    } finally {
      if (prevSeedUserId === undefined) {
        delete process.env.SEED_USER_ID
      } else {
        process.env.SEED_USER_ID = prevSeedUserId
      }

      await db
        .from('telemetry_requests')
        .where('scope_type', 'personal')
        .where('scope_id', String(seedUser.id))
        .delete()
      await db
        .from('telemetry_turns')
        .where('scope_type', 'personal')
        .where('scope_id', String(seedUser.id))
        .delete()
      await seedUser.delete()
    }
  })
})

test.group(
  'GET /api/v1/analytics/organizations/:id (WakaTime-style member aggregation)',
  (group) => {
    const suffix = randomUUID().slice(0, 8)
    let owner: User
    let member: User
    let inactiveMember: User
    let outsider: User
    let orgId: number
    let ownerDeviceId: string
    let ownerDeviceKey: string
    let memberDeviceId: string
    let memberDeviceKey: string
    let outsiderDeviceId: string
    let outsiderDeviceKey: string

    group.setup(async () => {
      owner = await User.create({
        displayName: `Org Owner ${suffix}`,
        email: `org-owner-${suffix}@toktaken.test`,
        phoneNumber: null,
        avatarUrl: null,
        personalSlug: `org-owner-${suffix}`,
      })
      member = await User.create({
        displayName: `Org Member ${suffix}`,
        email: `org-member-${suffix}@toktaken.test`,
        phoneNumber: null,
        avatarUrl: null,
        personalSlug: `org-member-${suffix}`,
      })
      inactiveMember = await User.create({
        displayName: `Org Quiet ${suffix}`,
        email: `org-quiet-${suffix}@toktaken.test`,
        phoneNumber: null,
        avatarUrl: null,
        personalSlug: `org-quiet-${suffix}`,
      })
      outsider = await User.create({
        displayName: `Org Outsider ${suffix}`,
        email: `org-outsider-${suffix}@toktaken.test`,
        phoneNumber: null,
        avatarUrl: null,
        personalSlug: `org-outsider-${suffix}`,
      })

      const orgService = await app.container.make(OrganizationService)
      const created = await orgService.createOrganization(owner.id, {
        name: `Team Analytics ${suffix}`,
        slug: `team-analytics-${suffix}`,
      })
      orgId = created.organization.id

      await OrganizationMember.create({
        organizationId: orgId,
        userId: member.id,
        role: 'member',
      })
      await OrganizationMember.create({
        organizationId: orgId,
        userId: inactiveMember.id,
        role: 'member',
      })

      const deviceService = await app.container.make(DeviceService)
      const dOwner = await deviceService.createDevice(owner.id, {
        name: 'Owner Private Mac',
        kind: 'mac',
      })
      ownerDeviceId = dOwner.device.id
      ownerDeviceKey = dOwner.deviceKey

      const dMember = await deviceService.createDevice(member.id, {
        name: 'Member Private Linux',
        kind: 'desktop',
      })
      memberDeviceId = dMember.device.id
      memberDeviceKey = dMember.deviceKey

      const dOutsider = await deviceService.createDevice(outsider.id, {
        name: 'Outsider Machine',
        kind: 'server',
      })
      outsiderDeviceId = dOutsider.device.id
      outsiderDeviceKey = dOutsider.deviceKey
    })

    group.teardown(async () => {
      const deviceIds = [ownerDeviceId, memberDeviceId, outsiderDeviceId].filter(Boolean)
      if (deviceIds.length > 0) {
        await db.from('telemetry_requests').whereIn('device_id', deviceIds).delete()
        await db.from('telemetry_turns').whereIn('device_id', deviceIds).delete()
      }
      if (orgId) {
        await Organization.query().where('id', orgId).delete()
      }
      for (const user of [owner, member, inactiveMember, outsider]) {
        if (user) {
          await user.delete()
        }
      }
    })

    test('aggregates telemetry across organization members, hides private turns/devices, and blocks non-members', async ({
      client,
      assert,
    }) => {
      const nowMs = Date.now()
      const tStart = new Date(nowMs - 90 * 60 * 1000).toISOString()
      const tEnd = new Date(nowMs - 90 * 60 * 1000 + 3000).toISOString()

      // Owner personal device reports 10,000 tokens
      const ownerIngest = await client
        .post('/api/v1/ingest/turns')
        .header('Authorization', `Bearer ${ownerDeviceKey}`)
        .json({
          sessionId: `org-sess-owner-${suffix}`,
          turnId: `org-turn-owner-${suffix}`,
          harness: 'claude-code',
          projectKey: 'private-owner-repo',
          status: 'completed',
          startedAt: tStart,
          endedAt: tEnd,
          durationMs: 3000,
          requests: [
            {
              requestId: 'req-owner-1',
              sequence: 0,
              provider: 'anthropic',
              model: 'claude-sonnet-4-6',
              type: 'main',
              reasoningEffort: 'high',
              status: 'ok',
              startedAt: tStart,
              ttftMs: 300,
              durationMs: 3000,
              usage: {
                inputTokens: 1000,
                outputTokens: 1000,
                cacheReadTokens: 7000,
                cacheWriteTokens: 1000,
                reasoningTokens: 400,
              },
            },
          ],
        } satisfies TelemetryTurnIngestInput)
      ownerIngest.assertStatus(201)

      // Member personal device reports 25,000 tokens
      const memberIngest = await client
        .post('/api/v1/ingest/turns')
        .header('Authorization', `Bearer ${memberDeviceKey}`)
        .json({
          sessionId: `org-sess-member-${suffix}`,
          turnId: `org-turn-member-${suffix}`,
          harness: 'codex',
          projectKey: 'private-member-repo',
          status: 'completed',
          startedAt: tStart,
          endedAt: tEnd,
          durationMs: 5000,
          requests: [
            {
              requestId: 'req-member-1',
              sequence: 0,
              provider: 'openai',
              model: 'gpt-5.2-codex',
              type: 'main',
              reasoningEffort: 'medium',
              status: 'ok',
              startedAt: tStart,
              ttftMs: 500,
              durationMs: 5000,
              usage: {
                inputTokens: 5000,
                outputTokens: 5000,
                cacheReadTokens: 15000,
                cacheWriteTokens: 0,
                reasoningTokens: 2000,
              },
            },
          ],
        } satisfies TelemetryTurnIngestInput)
      memberIngest.assertStatus(201)

      // Outsider reports 900,000 tokens (must NEVER leak into organization totals)
      const outsiderIngest = await client
        .post('/api/v1/ingest/turns')
        .header('Authorization', `Bearer ${outsiderDeviceKey}`)
        .json({
          sessionId: `org-sess-outsider-${suffix}`,
          turnId: `org-turn-outsider-${suffix}`,
          harness: 'codex',
          status: 'completed',
          startedAt: tStart,
          endedAt: tEnd,
          durationMs: 2000,
          requests: [
            {
              requestId: 'req-outsider-1',
              sequence: 0,
              provider: 'openai',
              model: 'gpt-5.2-codex',
              type: 'main',
              status: 'ok',
              startedAt: tStart,
              durationMs: 2000,
              usage: {
                inputTokens: 300000,
                outputTokens: 100000,
                cacheReadTokens: 500000,
                cacheWriteTokens: 0,
                reasoningTokens: 0,
              },
            },
          ],
        } satisfies TelemetryTurnIngestInput)
      outsiderIngest.assertStatus(201)

      // Unauthenticated & non-member access rejected
      const unauthRes = await client.get(`/api/v1/analytics/organizations/${orgId}`)
      unauthRes.assertStatus(401)

      const outsiderRes = await client
        .get(`/api/v1/analytics/organizations/${orgId}`)
        .loginAs(outsider)
      outsiderRes.assertStatus(404)

      // Organization member queries aggregated team dashboard
      const orgRes = await client
        .get(`/api/v1/analytics/organizations/${orgId}`)
        .qs({ range: '24h' })
        .loginAs(member)
      orgRes.assertStatus(200)

      const body = unwrapData<OrganizationAnalyticsDashboardResponse>(orgRes.body())
      assert.equal(body.organization.id, orgId)
      assert.equal(body.organization.memberCount, 3)
      assert.equal(body.organization.role, 'member')
      assert.equal(body.summary.memberCount, 3)
      assert.equal(body.summary.activeMemberCount, 2)
      assert.equal(body.summary.totalTokens, 35000) // 10,000 + 25,000 (outsider excluded)
      assert.equal(body.summary.requestCount, 2)
      assert.equal(body.summary.turnCount, 2)
      assert.equal(body.summary.inputTokens, 6000)
      assert.equal(body.summary.outputTokens, 6000)
      assert.equal(body.summary.cacheReadTokens, 22000)
      assert.equal(body.summary.cacheWriteTokens, 1000)
      assert.equal(body.summary.reasoningTokens, 2400)

      // Privacy boundary: NO private recentTurns or devices exposed in organization response
      const rawBody = body as unknown as Record<string, unknown>
      assert.isUndefined(rawBody.recentTurns)
      assert.isUndefined((body.breakdowns as unknown as Record<string, unknown>).devices)
      assert.isUndefined((body.filterOptions as unknown as Record<string, unknown>).devices)

      // Members ordered by totalTokens DESC, including inactive member with 0 tokens
      assert.lengthOf(body.members, 3)
      assert.equal(body.members[0]?.userId, member.id)
      assert.equal(body.members[0]?.totalTokens, 25000)
      assert.equal(body.members[1]?.userId, owner.id)
      assert.equal(body.members[1]?.totalTokens, 10000)
      assert.equal(body.members[2]?.userId, inactiveMember.id)
      assert.equal(body.members[2]?.totalTokens, 0)

      // Filtering org dashboard by model narrows totals while retaining base filter options
      const filteredRes = await client
        .get(`/api/v1/analytics/organizations/${orgId}`)
        .qs({ range: '24h', model: 'claude-sonnet-4-6' })
        .loginAs(owner)
      filteredRes.assertStatus(200)
      const filtered = unwrapData<OrganizationAnalyticsDashboardResponse>(filteredRes.body())
      assert.equal(filtered.summary.totalTokens, 10000)
      assert.equal(filtered.summary.activeMemberCount, 1)
      assert.deepEqual(filtered.filterOptions.models, ['claude-sonnet-4-6', 'gpt-5.2-codex'])

      // Personal view remains strictly personal (owner only sees their own 10,000 tokens)
      const personalRes = await client
        .get('/api/v1/analytics/personal')
        .qs({ range: '24h' })
        .loginAs(owner)
      personalRes.assertStatus(200)
      const personal = unwrapData<PersonalAnalyticsDashboardResponse>(personalRes.body())
      assert.equal(personal.summary.totalTokens, 10000)
    })
  }
)
