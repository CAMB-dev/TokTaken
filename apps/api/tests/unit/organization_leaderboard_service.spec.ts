import { test } from '@japa/runner'
import type { OrganizationMemberSummary, TelemetryBreakdownItem } from '@toktaken/shared'
import ModelPricingService from '#services/model_pricing_service'
import {
  buildOrganizationLeaderboardDimensionRankings,
  buildOrganizationLeaderboardMembers,
} from '#services/organization_leaderboard_service'

function makeBreakdown(overrides: Partial<TelemetryBreakdownItem> = {}): TelemetryBreakdownItem {
  return {
    key: '1',
    requestCount: 10,
    turnCount: 5,
    errorCount: 0,
    inputTokens: 100_000,
    outputTokens: 20_000,
    cacheReadTokens: 100_000,
    cacheWriteTokens: 0,
    cacheWriteByTtl: {},
    reasoningTokens: 5_000,
    totalTokens: 220_000,
    avgLatencyMs: 1200,
    avgTtftMs: 300,
    ...overrides,
  }
}

function makeMember(overrides: Partial<OrganizationMemberSummary> = {}): OrganizationMemberSummary {
  return {
    userId: 1,
    displayName: 'Alice',
    email: null,
    phoneNumber: null,
    initials: 'AL',
    avatarUrl: null,
    role: 'owner',
    joinedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

test.group('OrganizationLeaderboardService | pure aggregators', () => {
  const pricing = new ModelPricingService()

  test('ranks members by estimatedCostUsd and resolves viewerEntry even when truncated by limit', ({
    assert,
  }) => {
    const members = [
      makeMember({ userId: 1, displayName: 'Alice', role: 'owner' }),
      makeMember({ userId: 2, displayName: 'Bob', initials: 'BO', role: 'member' }),
      makeMember({ userId: 3, displayName: 'Carol', initials: 'CA', role: 'admin' }),
    ]

    // User 1 uses expensive Opus with moderate tokens; User 2 uses cheap Haiku with more tokens
    const userBreakdowns = [
      makeBreakdown({
        key: '1',
        inputTokens: 200_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        totalTokens: 300_000,
        turnCount: 10,
      }),
      makeBreakdown({
        key: '2',
        inputTokens: 500_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        totalTokens: 600_000,
        turnCount: 25,
      }),
    ]

    const userModelBreakdowns = [
      makeBreakdown({
        key: '1',
        secondaryKey: 'claude-opus-4-6',
        inputTokens: 200_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        totalTokens: 300_000,
      }),
      makeBreakdown({
        key: '2',
        secondaryKey: 'claude-3-5-haiku',
        inputTokens: 500_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        totalTokens: 600_000,
      }),
    ]

    const userHarnessBreakdowns = [
      makeBreakdown({ key: '1', secondaryKey: 'claude-code', totalTokens: 300_000 }),
      makeBreakdown({ key: '2', secondaryKey: 'antigravity-cli', totalTokens: 600_000 }),
    ]

    const result = buildOrganizationLeaderboardMembers({
      members,
      userBreakdowns,
      userModelBreakdowns,
      userHarnessBreakdowns,
      modelPricingService: pricing,
      viewerUserId: 2,
      sortBy: 'cost',
      limit: 1,
    })

    assert.equal(result.summary.memberCount, 3)
    assert.equal(result.summary.activeMemberCount, 2)
    assert.equal(result.summary.totalTokens, 900_000)
    assert.isAbove(result.summary.estimatedCostUsd, 0)

    // Only top 1 returned in entries (Alice via higher Opus cost), but viewerEntry still finds Bob at rank #2
    assert.lengthOf(result.entries, 1)
    assert.equal(result.entries[0]?.userId, 1)
    assert.equal(result.entries[0]?.rank, 1)
    assert.equal(result.entries[0]?.topModel, 'claude-opus-4-6')
    assert.equal(result.entries[0]?.topHarness, 'claude-code')

    assert.isNotNull(result.viewerEntry)
    assert.equal(result.viewerEntry?.userId, 2)
    assert.equal(result.viewerEntry?.rank, 2)
    assert.closeTo(
      (result.entries[0]?.costShare ?? 0) + (result.viewerEntry?.costShare ?? 0),
      1,
      1e-6
    )
  })

  test('computes harness dimension rankings with model-attributed cost and distinct member count', ({
    assert,
  }) => {
    const memberUserIds = new Set(['1', '2'])
    const harnessBreakdowns = [
      makeBreakdown({ key: 'claude-code', totalTokens: 400_000, turnCount: 12 }),
      makeBreakdown({ key: 'antigravity-cli', totalTokens: 200_000, turnCount: 8 }),
    ]
    const userHarnessBreakdowns = [
      makeBreakdown({ key: '1', secondaryKey: 'claude-code', totalTokens: 250_000 }),
      makeBreakdown({ key: '2', secondaryKey: 'claude-code', totalTokens: 150_000 }),
      makeBreakdown({ key: '2', secondaryKey: 'antigravity-cli', totalTokens: 200_000 }),
    ]
    const modelHarnessBreakdowns = [
      makeBreakdown({
        key: 'claude-opus-4-6',
        secondaryKey: 'claude-code',
        inputTokens: 300_000,
        outputTokens: 100_000,
        cacheReadTokens: 0,
        totalTokens: 400_000,
      }),
      makeBreakdown({
        key: 'claude-3-5-haiku',
        secondaryKey: 'antigravity-cli',
        inputTokens: 150_000,
        outputTokens: 50_000,
        cacheReadTokens: 0,
        totalTokens: 200_000,
      }),
    ]

    const rankings = buildOrganizationLeaderboardDimensionRankings({
      dimension: 'harness',
      dimensionBreakdowns: harnessBreakdowns,
      userDimensionBreakdowns: userHarnessBreakdowns,
      modelHarnessBreakdowns,
      memberUserIds,
      topCompanionByKey: new Map([
        ['claude-code', 'claude-opus-4-6'],
        ['antigravity-cli', 'claude-3-5-haiku'],
      ]),
      modelPricingService: pricing,
      sortBy: 'cost',
      limit: 50,
    })

    assert.lengthOf(rankings, 2)
    assert.equal(rankings[0]?.key, 'claude-code')
    assert.equal(rankings[0]?.memberCount, 2)
    assert.equal(rankings[0]?.topCompanion, 'claude-opus-4-6')
    assert.isAbove(rankings[0]?.estimatedCostUsd ?? 0, rankings[1]?.estimatedCostUsd ?? 0)
    assert.equal(rankings[1]?.key, 'antigravity-cli')
    assert.equal(rankings[1]?.memberCount, 1)
  })
})
