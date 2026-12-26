import { test } from '@japa/runner'
import type { TelemetryBreakdownItem } from '@toktaken/shared'
import ModelPricingService from '#services/model_pricing_service'
import {
  buildDimensionRankingItems,
  buildModelRankingItems,
  computeOrganizationViewerRanking,
} from '#services/overview_rankings_aggregator'

function makeBreakdownRow(
  overrides: Partial<TelemetryBreakdownItem> & Pick<TelemetryBreakdownItem, 'key'>
): TelemetryBreakdownItem {
  return {
    requestCount: 1,
    turnCount: 1,
    errorCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    cacheWriteByTtl: {},
    reasoningTokens: 0,
    totalTokens: 0,
    avgLatencyMs: null,
    avgTtftMs: null,
    ...overrides,
  }
}

test.group('overview_rankings_aggregator', () => {
  const pricing = new ModelPricingService()

  test('computes model ranking items with exact USD cost and sorts by totalTokens desc', ({
    assert,
  }) => {
    const models = buildModelRankingItems(
      [
        makeBreakdownRow({
          key: 'claude-opus-4-6',
          inputTokens: 100_000,
          outputTokens: 20_000,
          totalTokens: 120_000,
          requestCount: 3,
          turnCount: 2,
        }),
        makeBreakdownRow({
          key: 'gpt-4o-mini',
          inputTokens: 500_000,
          outputTokens: 100_000,
          totalTokens: 600_000,
          requestCount: 10,
          turnCount: 4,
        }),
      ],
      pricing
    )

    assert.lengthOf(models, 2)
    // Default sort is totalTokens DESC
    assert.equal(models[0]?.key, 'gpt-4o-mini')
    assert.equal(models[1]?.key, 'claude-opus-4-6')
    // Opus is much more expensive per token than gpt-4o-mini even with fewer tokens
    assert.isAbove(models[1]!.estimatedCostUsd, models[0]!.estimatedCostUsd)
  })

  test('attributes multi-model USD cost accurately to harnesses and devices without double-counting turns', ({
    assert,
  }) => {
    const primary = [
      makeBreakdownRow({
        key: 'claude-code',
        totalTokens: 300_000,
        requestCount: 4,
        turnCount: 2,
      }),
      makeBreakdownRow({
        key: 'codex',
        totalTokens: 500_000,
        requestCount: 5,
        turnCount: 3,
      }),
    ]

    const pairs = [
      makeBreakdownRow({
        key: 'claude-code',
        secondaryKey: 'claude-opus-4-6',
        inputTokens: 200_000,
        outputTokens: 50_000,
        cacheWriteTokens: 50_000,
        cacheWriteByTtl: { '3600': 50_000 },
        totalTokens: 300_000,
      }),
      makeBreakdownRow({
        key: 'codex',
        secondaryKey: 'gpt-4o-mini',
        inputTokens: 400_000,
        outputTokens: 100_000,
        totalTokens: 500_000,
      }),
    ]

    const items = buildDimensionRankingItems({
      primaryBreakdowns: primary,
      dimensionModelBreakdowns: pairs,
      modelPricingService: pricing,
      resolveLabel: (key) => key,
    })

    assert.lengthOf(items, 2)
    assert.equal(items[0]?.key, 'codex')
    assert.equal(items[0]?.totalTokens, 500_000)
    assert.equal(items[0]?.turnCount, 3)

    assert.equal(items[1]?.key, 'claude-code')
    assert.equal(items[1]?.totalTokens, 300_000)
    assert.equal(items[1]?.turnCount, 2)
    // claude-code (Opus + 1h cache write) costs strictly more than codex (gpt-4o-mini)
    assert.isAbove(items[1]!.estimatedCostUsd, items[0]!.estimatedCostUsd)
    assert.isUndefined(items[0]?.avatarUrl)
    assert.isUndefined(items[0]?.initials)
  })

  test('attaches optional member metadata (avatarUrl and initials) via resolveMeta when present', ({
    assert,
  }) => {
    const primary = [
      makeBreakdownRow({ key: '101', totalTokens: 400_000, requestCount: 4, turnCount: 2 }),
      makeBreakdownRow({ key: '102', totalTokens: 200_000, requestCount: 2, turnCount: 1 }),
      makeBreakdownRow({ key: '103', totalTokens: 100_000, requestCount: 1, turnCount: 1 }),
    ]
    const pairs = [
      makeBreakdownRow({
        key: '101',
        secondaryKey: 'claude-sonnet-4-6',
        inputTokens: 350_000,
        outputTokens: 50_000,
        totalTokens: 400_000,
      }),
      makeBreakdownRow({
        key: '102',
        secondaryKey: 'claude-sonnet-4-6',
        inputTokens: 150_000,
        outputTokens: 50_000,
        totalTokens: 200_000,
      }),
      makeBreakdownRow({
        key: '103',
        secondaryKey: 'claude-sonnet-4-6',
        inputTokens: 80_000,
        outputTokens: 20_000,
        totalTokens: 100_000,
      }),
    ]

    const metaMap = new Map<string, { avatarUrl: string | null; initials: string }>([
      ['101', { avatarUrl: 'https://example.com/u101.png', initials: 'AL' }],
      ['102', { avatarUrl: null, initials: 'BO' }],
    ])

    const items = buildDimensionRankingItems({
      primaryBreakdowns: primary,
      dimensionModelBreakdowns: pairs,
      modelPricingService: pricing,
      resolveLabel: (key) => `User ${key}`,
      resolveMeta: (key) => metaMap.get(key),
    })

    assert.lengthOf(items, 3)
    assert.equal(items[0]?.key, '101')
    assert.equal(items[0]?.avatarUrl, 'https://example.com/u101.png')
    assert.equal(items[0]?.initials, 'AL')

    assert.equal(items[1]?.key, '102')
    assert.isNull(items[1]?.avatarUrl)
    assert.equal(items[1]?.initials, 'BO')

    assert.equal(items[2]?.key, '103')
    assert.isUndefined(items[2]?.avatarUrl)
    assert.isUndefined(items[2]?.initials)
  })

  test('computes viewer rank independently by totalTokens vs estimatedCostUsd and handles inactive/tied viewers', ({
    assert,
  }) => {
    const memberBreakdowns = [
      makeBreakdownRow({ key: '101', totalTokens: 600_000, requestCount: 5 }),
      makeBreakdownRow({ key: '102', totalTokens: 120_000, requestCount: 2 }),
      makeBreakdownRow({ key: '103', totalTokens: 120_000, requestCount: 1 }),
    ]
    const memberModelBreakdowns = [
      // User 101: huge tokens on cheap gpt-4o-mini -> rank #1 by tokens, #2 by cost
      makeBreakdownRow({
        key: '101',
        secondaryKey: 'gpt-4o-mini',
        inputTokens: 500_000,
        outputTokens: 100_000,
        totalTokens: 600_000,
        requestCount: 5,
      }),
      // User 102: fewer tokens on expensive claude-opus-4-6 -> rank #2 (tied) by tokens, #1 by cost
      makeBreakdownRow({
        key: '102',
        secondaryKey: 'claude-opus-4-6',
        inputTokens: 100_000,
        outputTokens: 20_000,
        totalTokens: 120_000,
        requestCount: 2,
      }),
      // User 103: tied on tokens with 102, cheapest model -> rank #2 (tied) by tokens, #3 by cost
      makeBreakdownRow({
        key: '103',
        secondaryKey: 'gpt-5-nano',
        inputTokens: 100_000,
        outputTokens: 20_000,
        totalTokens: 120_000,
        requestCount: 1,
      }),
    ]

    const rank101 = computeOrganizationViewerRanking({
      viewerUserId: 101,
      memberBreakdowns,
      memberModelBreakdowns,
      modelPricingService: pricing,
      activeMemberCount: 3,
    })
    assert.equal(rank101.byTokens.rank, 1)
    assert.equal(rank101.byTokens.activeMemberCount, 3)
    assert.equal(rank101.byTokens.value, 600_000)
    assert.equal(rank101.byCost.rank, 2)
    assert.equal(rank101.byCost.activeMemberCount, 3)

    const rank102 = computeOrganizationViewerRanking({
      viewerUserId: 102,
      memberBreakdowns,
      memberModelBreakdowns,
      modelPricingService: pricing,
      activeMemberCount: 3,
    })
    assert.equal(rank102.byTokens.rank, 2)
    assert.equal(rank102.byCost.rank, 1)

    const rank103 = computeOrganizationViewerRanking({
      viewerUserId: 103,
      memberBreakdowns,
      memberModelBreakdowns,
      modelPricingService: pricing,
      activeMemberCount: 3,
    })
    // Tied on tokens with user 102 -> competition rank #2, lowest cost -> #3
    assert.equal(rank103.byTokens.rank, 2)
    assert.equal(rank103.byCost.rank, 3)

    // Inactive member 999 -> null rank, activeMemberCount still reflects active users
    const rankInactive = computeOrganizationViewerRanking({
      viewerUserId: 999,
      memberBreakdowns,
      memberModelBreakdowns,
      modelPricingService: pricing,
      activeMemberCount: 3,
    })
    assert.isNull(rankInactive.byTokens.rank)
    assert.equal(rankInactive.byTokens.activeMemberCount, 3)
    assert.equal(rankInactive.byTokens.value, 0)
    assert.isNull(rankInactive.byCost.rank)
    assert.equal(rankInactive.byCost.activeMemberCount, 3)
    assert.equal(rankInactive.byCost.value, 0)
  })
})
