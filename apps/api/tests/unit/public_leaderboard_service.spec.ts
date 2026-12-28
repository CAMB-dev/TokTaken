import { test } from '@japa/runner'
import type {
  HealthDependencyStatus,
  TelemetryBreakdownItem,
  TelemetryBreakdownQuery,
  TelemetryFilterValues,
  TelemetryFilterValuesQuery,
  TelemetryRecentTurnItem,
  TelemetryRecentTurnsQuery,
  TelemetrySummaryMetrics,
  TelemetrySummaryQuery,
  TelemetryTimeSeriesPoint,
  TelemetryTimeSeriesQuery,
  TelemetryTurnBatchIngestResponse,
  TelemetryTurnIngestRecord,
  TelemetryTurnIngestResponse,
} from '@toktaken/shared'
import type User from '#models/user'
import type UserRepository from '#repositories/user_repository'
import { resolveOverviewTrendWindow } from '#services/overview_trend_windows'
import PublicLeaderboardService, {
  buildPublicLeaderboardData,
  buildPublicLeaderboardDimensionRankings,
  buildPublicLeaderboardStackedSeries,
  CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS,
  STACKED_SERIES_OTHER_KEY,
  type PublicLeaderboardUserMeta,
} from '#services/public_leaderboard_service'
import PublicProfileIdCodec from '#services/public_profile_id_codec'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

function makeRow(
  overrides: Partial<TelemetryBreakdownItem> & { key: string }
): TelemetryBreakdownItem {
  return {
    label: overrides.key,
    totalTokens: 100_000,
    inputTokens: 20_000,
    outputTokens: 20_000,
    reasoningTokens: 5_000,
    cacheReadTokens: 60_000,
    cacheWriteTokens: 0,
    cacheWriteByTtl: {},
    requestCount: 10,
    turnCount: 4,
    errorCount: 0,
    avgLatencyMs: 1200,
    avgTtftMs: 300,
    ...overrides,
  }
}

test.group('PublicLeaderboardService aggregator (unit)', () => {
  const users: PublicLeaderboardUserMeta[] = [
    { id: 1, personalSlug: 'alice', displayName: 'Alice', initials: 'AL', avatarUrl: null },
    { id: 2, personalSlug: 'bob', displayName: 'Bob', initials: 'BO', avatarUrl: null },
    { id: 3, personalSlug: 'carol', displayName: 'Carol', initials: 'CA', avatarUrl: null },
  ]

  test('ranks opt-in public users by tokens with competition tie-breaking and ignores private users', ({
    assert,
  }) => {
    const result = buildPublicLeaderboardData({
      publicUsers: users,
      userBreakdowns: [
        makeRow({ key: '1', totalTokens: 500_000, turnCount: 20, reasoningTokens: 40_000 }),
        makeRow({ key: '2', totalTokens: 500_000, turnCount: 12, reasoningTokens: 80_000 }),
        makeRow({ key: '3', totalTokens: 250_000, turnCount: 30, reasoningTokens: 10_000 }),
        // Private user id=999 must be ignored even if present in breakdown rows
        makeRow({ key: '999', totalTokens: 9_999_999, turnCount: 500 }),
      ],
      userModelBreakdowns: [
        makeRow({ key: '1', secondaryKey: 'claude-sonnet-4-5', totalTokens: 400_000 }),
        makeRow({ key: '2', secondaryKey: 'gpt-5', totalTokens: 500_000 }),
      ],
      userHarnessBreakdowns: [
        makeRow({ key: '1', secondaryKey: 'claude-code', totalTokens: 500_000 }),
        makeRow({ key: '2', secondaryKey: 'cursor', totalTokens: 500_000 }),
      ],
      sortBy: 'tokens',
      limit: 50,
    })

    assert.equal(result.summary.publicProfileCount, 3)
    assert.equal(result.summary.activeDeveloperCount, 3)
    assert.equal(result.summary.totalTokens, 1_250_000)

    assert.equal(result.entries.length, 3)
    assert.equal(result.entries[0]?.personalSlug, 'alice')
    assert.equal(result.entries[0]?.rank, 1)
    assert.equal(result.entries[0]?.topModel, 'claude-sonnet-4-5')
    assert.equal(result.entries[0]?.topHarness, 'claude-code')

    // Tie on totalTokens shares rank 1; third user gets rank 3
    assert.equal(result.entries[1]?.personalSlug, 'bob')
    assert.equal(result.entries[1]?.rank, 1)
    assert.equal(result.entries[2]?.personalSlug, 'carol')
    assert.equal(result.entries[2]?.rank, 3)
  })

  test('sorts by turns, reasoningTokens, and prioritizes eligible users on cacheHitRate', ({
    assert,
  }) => {
    const breakdowns: TelemetryBreakdownItem[] = [
      // Tiny volume with 99% cache hit (below eligibility threshold)
      makeRow({
        key: '1',
        totalTokens: 1_000,
        inputTokens: 10,
        cacheReadTokens: 990,
        turnCount: 1,
        outputTokens: 100,
        reasoningTokens: 0,
      }),
      // Large volume with 80% cache hit (eligible)
      makeRow({
        key: '2',
        totalTokens: CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS * 2,
        inputTokens: 20_000,
        cacheReadTokens: 80_000,
        turnCount: 15,
        outputTokens: 30_000,
        reasoningTokens: 25_000,
      }),
      // Large volume with 90% cache hit (eligible)
      makeRow({
        key: '3',
        totalTokens: CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS * 2,
        inputTokens: 10_000,
        cacheReadTokens: 90_000,
        turnCount: 40,
        outputTokens: 20_000,
        reasoningTokens: 5_000,
      }),
    ]

    const byCache = buildPublicLeaderboardData({
      publicUsers: users,
      userBreakdowns: breakdowns,
      userModelBreakdowns: [],
      userHarnessBreakdowns: [],
      sortBy: 'cacheHitRate',
      limit: 50,
    })
    assert.deepEqual(
      byCache.entries.map((e) => e.personalSlug),
      ['carol', 'bob', 'alice']
    )

    const byTurns = buildPublicLeaderboardData({
      publicUsers: users,
      userBreakdowns: breakdowns,
      userModelBreakdowns: [],
      userHarnessBreakdowns: [],
      sortBy: 'turns',
      limit: 50,
    })
    assert.deepEqual(
      byTurns.entries.map((e) => e.personalSlug),
      ['carol', 'bob', 'alice']
    )

    const byReasoning = buildPublicLeaderboardData({
      publicUsers: users,
      userBreakdowns: breakdowns,
      userModelBreakdowns: [],
      userHarnessBreakdowns: [],
      sortBy: 'reasoningTokens',
      limit: 50,
    })
    assert.deepEqual(
      byReasoning.entries.map((e) => e.personalSlug),
      ['bob', 'carol', 'alice']
    )
  })

  test('PublicLeaderboardService encodes public user IDs via codec even when DB personalSlug is null', async ({
    assert,
  }) => {
    const idCodec = new PublicProfileIdCodec('test-leaderboard-codec-secret-32!')
    const repo = {
      listPublicProfiles: async () =>
        [
          {
            id: 7,
            personalSlug: null,
            displayName: 'Null Slug Dev',
            initials: 'NS',
            avatarUrl: null,
          },
          {
            id: 8,
            personalSlug: 'legacy-username',
            displayName: 'Legacy Slug Dev',
            initials: 'LS',
            avatarUrl: null,
          },
        ] as unknown as User[],
    } as unknown as UserRepository

    class StubStore extends TelemetryStoreContract {
      readonly driverName = 'postgres'
      async ingestTurn(_record: TelemetryTurnIngestRecord): Promise<TelemetryTurnIngestResponse> {
        throw new Error('not used')
      }
      async ingestTurnBatch(
        _records: readonly TelemetryTurnIngestRecord[]
      ): Promise<TelemetryTurnBatchIngestResponse> {
        throw new Error('not used')
      }
      async querySummary(_query: TelemetrySummaryQuery): Promise<TelemetrySummaryMetrics> {
        throw new Error('not used')
      }
      async queryTimeSeries(_query: TelemetryTimeSeriesQuery): Promise<TelemetryTimeSeriesPoint[]> {
        return []
      }
      async queryBreakdown(query: TelemetryBreakdownQuery): Promise<TelemetryBreakdownItem[]> {
        if (query.dimension === 'ownerUserId' && !query.secondaryDimension) {
          return [
            makeRow({ key: '7', totalTokens: 300_000 }),
            makeRow({ key: '8', totalTokens: 150_000 }),
          ]
        }
        return []
      }
      async queryRecentTurns(
        _query: TelemetryRecentTurnsQuery
      ): Promise<TelemetryRecentTurnItem[]> {
        return []
      }
      async queryFilterValues(_query: TelemetryFilterValuesQuery): Promise<TelemetryFilterValues> {
        return { models: [], harnesses: [], deviceIds: [], requestTypes: [], reasoningEfforts: [] }
      }
      async deleteByDevice(_deviceId: string) {
        return { deletedRequests: 0, deletedTurns: 0 }
      }
      async healthCheck(): Promise<HealthDependencyStatus> {
        return { status: 'up', driver: 'postgres', latencyMs: 1 }
      }
    }

    const service = new PublicLeaderboardService(repo, new StubStore(), idCodec)
    const response = await service.getLeaderboard({ range: 'last_7d', sortBy: 'tokens' })

    assert.equal(response.summary.publicProfileCount, 2)
    assert.equal(response.entries.length, 2)
    assert.equal(response.entries[0]?.personalSlug, idCodec.encode(7))
    assert.equal(response.entries[1]?.personalSlug, idCodec.encode(8))
    assert.equal(response.modelTimeSeries.bucket, '1d')
    assert.equal(response.modelTimeSeries.points.length, 7)
    assert.equal(response.harnessTimeSeries.bucket, '1d')
    assert.equal(response.harnessTimeSeries.points.length, 7)
    assert.notInclude(JSON.stringify(response), 'legacy-username')
  })

  test('buildPublicLeaderboardDimensionRankings computes developerCount, topCompanion, and competition rank', ({
    assert,
  }) => {
    const publicUserIds = new Set(['1', '2', '3'])
    const rankings = buildPublicLeaderboardDimensionRankings({
      dimensionBreakdowns: [
        makeRow({
          key: 'claude-sonnet-4-5',
          totalTokens: 600_000,
          inputTokens: 100_000,
          cacheReadTokens: 400_000,
          outputTokens: 100_000,
          reasoningTokens: 25_000,
          turnCount: 30,
        }),
        makeRow({
          key: 'gpt-5',
          totalTokens: 600_000,
          inputTokens: 200_000,
          cacheReadTokens: 300_000,
          outputTokens: 100_000,
          reasoningTokens: 50_000,
          turnCount: 20,
        }),
        makeRow({
          key: 'gemini-2.5-pro',
          totalTokens: 1_000,
          inputTokens: 10,
          cacheReadTokens: 990,
          outputTokens: 100,
          reasoningTokens: 10,
          turnCount: 1,
        }),
      ],
      userDimensionBreakdowns: [
        makeRow({ key: '1', secondaryKey: 'claude-sonnet-4-5', totalTokens: 400_000 }),
        makeRow({ key: '2', secondaryKey: 'claude-sonnet-4-5', totalTokens: 200_000 }),
        makeRow({ key: '999', secondaryKey: 'claude-sonnet-4-5', totalTokens: 999_999 }),
        makeRow({ key: '2', secondaryKey: 'gpt-5', totalTokens: 600_000 }),
        makeRow({ key: '3', secondaryKey: 'gemini-2.5-pro', totalTokens: 1_000 }),
      ],
      publicUserIds,
      topCompanionByKey: new Map([
        ['claude-sonnet-4-5', 'claude-code'],
        ['gpt-5', 'codex'],
      ]),
      sortBy: 'tokens',
      limit: 50,
    })

    assert.equal(rankings.length, 3)
    assert.equal(rankings[0]?.key, 'claude-sonnet-4-5')
    assert.equal(rankings[0]?.rank, 1)
    assert.equal(rankings[0]?.developerCount, 2)
    assert.equal(rankings[0]?.topCompanion, 'claude-code')
    // Tie on totalTokens -> shares rank 1
    assert.equal(rankings[1]?.key, 'gpt-5')
    assert.equal(rankings[1]?.rank, 1)
    assert.equal(rankings[1]?.developerCount, 1)
    assert.equal(rankings[1]?.topCompanion, 'codex')
    assert.equal(rankings[2]?.key, 'gemini-2.5-pro')
    assert.equal(rankings[2]?.rank, 3)
    assert.isNull(rankings[2]?.topCompanion)

    // cacheHitRate prioritizes eligible (>= 50k input+cacheRead) over tiny 99% model
    const byCache = buildPublicLeaderboardDimensionRankings({
      dimensionBreakdowns: [
        makeRow({
          key: 'claude-sonnet-4-5',
          totalTokens: 600_000,
          inputTokens: 100_000,
          cacheReadTokens: 400_000,
        }),
        makeRow({
          key: 'gpt-5',
          totalTokens: 600_000,
          inputTokens: 200_000,
          cacheReadTokens: 300_000,
        }),
        makeRow({
          key: 'gemini-2.5-pro',
          totalTokens: 1_000,
          inputTokens: 10,
          cacheReadTokens: 990,
        }),
      ],
      userDimensionBreakdowns: [],
      publicUserIds,
      topCompanionByKey: new Map(),
      sortBy: 'cacheHitRate',
      limit: 50,
    })
    assert.deepEqual(
      byCache.map((item) => item.key),
      ['claude-sonnet-4-5', 'gpt-5', 'gemini-2.5-pro']
    )
  })

  test('buildPublicLeaderboardStackedSeries folds tail beyond top 8 into __other__ and zero-fills 24h today buckets', ({
    assert,
  }) => {
    const nowMs = Date.UTC(2026, 5, 15, 14, 30, 0)
    const win = resolveOverviewTrendWindow('today', 0, nowMs)
    const hour5Iso = new Date(win.currentStartMs + 5 * 3600_000).toISOString()

    // Create 10 distinct models in hour 5
    const rawPoints: TelemetryTimeSeriesPoint[] = Array.from({ length: 10 }, (_, idx) => ({
      bucketStart: hour5Iso,
      dimensions: { model: `model-${String(idx + 1).padStart(2, '0')}` },
      eventCount: 1,
      requestCount: 1,
      turnCount: 1,
      errorCount: 0,
      inputTokens: 0,
      outputTokens: 1_000 * (10 - idx),
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      reasoningTokens: 100 * (10 - idx),
      totalTokens: 10_000 * (10 - idx),
      totalCostUsd: 0,
      avgLatencyMs: null,
    }))

    const stacked = buildPublicLeaderboardStackedSeries({
      range: 'today',
      window: win,
      dimension: 'model',
      points: rawPoints,
    })

    assert.equal(stacked.bucket, '1h')
    assert.equal(stacked.points.length, 24)
    // Top 8 + __other__ = 9 series items
    assert.equal(stacked.series.length, 9)
    assert.equal(stacked.series[0]?.key, 'model-01')
    assert.equal(stacked.series[7]?.key, 'model-08')
    assert.equal(stacked.series[8]?.key, STACKED_SERIES_OTHER_KEY)
    assert.equal(stacked.series[8]?.label, '其他')
    assert.isTrue(stacked.series[8]?.isOther)
    // Tail models 09 (20k) + 10 (10k) = 30k
    assert.equal(stacked.series[8]?.totalTokens, 30_000)

    // Hour 0 is zero-filled
    assert.equal(stacked.points[0]?.totalTokens, 0)
    assert.equal(stacked.points[0]?.segments.length, 0)

    // Hour 5 has 9 segments summing to 550k
    const hour5 = stacked.points[5]!
    assert.equal(hour5.totalTokens, 550_000)
    assert.equal(hour5.turnCount, 10)
    assert.equal(hour5.segments.length, 9)
    assert.equal(hour5.segments[8]?.key, STACKED_SERIES_OTHER_KEY)
    assert.equal(hour5.segments[8]?.totalTokens, 30_000)
    assert.equal(hour5.segments[8]?.turnCount, 2)
  })

  test('buildPublicLeaderboardStackedSeries aggregates this_year daily buckets into Monday-aligned weekly buckets', ({
    assert,
  }) => {
    // 2026-01-20 UTC (Jan 1 is Thursday -> week 0: Jan 1-4, week 1: Jan 5-11, week 2: Jan 12-18, week 3: Jan 19-20)
    const nowMs = Date.UTC(2026, 0, 20, 12, 0, 0)
    const win = resolveOverviewTrendWindow('this_year', 0, nowMs)

    const rawPoints: TelemetryTimeSeriesPoint[] = [
      {
        bucketStart: new Date(Date.UTC(2026, 0, 1)).toISOString(),
        dimensions: { harness: 'claude-code' },
        eventCount: 2,
        requestCount: 2,
        turnCount: 2,
        errorCount: 0,
        inputTokens: 0,
        outputTokens: 500,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 100,
        totalTokens: 5_000,
        totalCostUsd: 0,
        avgLatencyMs: null,
      },
      {
        bucketStart: new Date(Date.UTC(2026, 0, 3)).toISOString(),
        dimensions: { harness: 'claude-code' },
        eventCount: 3,
        requestCount: 3,
        turnCount: 3,
        errorCount: 0,
        inputTokens: 0,
        outputTokens: 1_000,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 200,
        totalTokens: 7_000,
        totalCostUsd: 0,
        avgLatencyMs: null,
      },
      {
        bucketStart: new Date(Date.UTC(2026, 0, 12)).toISOString(),
        dimensions: { harness: 'codex' },
        eventCount: 1,
        requestCount: 1,
        turnCount: 1,
        errorCount: 0,
        inputTokens: 0,
        outputTokens: 400,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 50,
        totalTokens: 4_000,
        totalCostUsd: 0,
        avgLatencyMs: null,
      },
    ]

    const stacked = buildPublicLeaderboardStackedSeries({
      range: 'this_year',
      window: win,
      dimension: 'harness',
      points: rawPoints,
    })

    assert.equal(stacked.bucket, '1w')
    assert.equal(stacked.points.length, 4)
    assert.deepEqual(
      stacked.points.map((p) => p.label),
      ['2026-01-01', '2026-01-05', '2026-01-12', '2026-01-19']
    )
    // Week 0 aggregates Jan 1 (5k) + Jan 3 (7k) = 12k
    assert.equal(stacked.points[0]?.totalTokens, 12_000)
    assert.equal(stacked.points[0]?.turnCount, 5)
    assert.equal(stacked.points[0]?.reasoningTokens, 300)
    // Week 1 has 0
    assert.equal(stacked.points[1]?.totalTokens, 0)
    // Week 2 has codex 4k
    assert.equal(stacked.points[2]?.totalTokens, 4_000)
    assert.equal(stacked.points[2]?.segments[0]?.key, 'codex')
  })
})
