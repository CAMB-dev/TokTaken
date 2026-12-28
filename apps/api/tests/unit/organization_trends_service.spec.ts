import { test } from '@japa/runner'
import {
  ORGANIZATION_TRENDS_BUCKET_DAYS,
  ORGANIZATION_TRENDS_WEEK_COUNT,
  type TelemetryTimeSeriesPoint,
} from '@toktaken/shared'
import {
  buildOrganizationTrendsAnalytics,
  buildOrganizationTrendsStackedSeries,
  formatReasoningEffortLabel,
  resolveOrganizationTrendsWindow,
} from '#services/organization_trends_service'
import { STACKED_SERIES_OTHER_KEY } from '#services/public_leaderboard_service'

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

function makePoint(
  overrides: Partial<TelemetryTimeSeriesPoint> & { bucketStart: string }
): TelemetryTimeSeriesPoint {
  return {
    dimensions: {},
    eventCount: 1,
    requestCount: 1,
    turnCount: 1,
    errorCount: 0,
    inputTokens: 10_000,
    outputTokens: 4_000,
    cacheReadTokens: 30_000,
    cacheWriteTokens: 2_000,
    reasoningTokens: 1_000,
    totalTokens: 46_000,
    totalCostUsd: 0.25,
    cacheSavingsUsd: 0.12,
    avgLatencyMs: 900,
    avgTtftMs: 200,
    ...overrides,
  }
}

test.group('OrganizationTrendsService | window & pure aggregators (unit)', () => {
  test('resolves 52 rolling 7-day buckets (364 local calendar days) aligned to UTC+8 midnight', ({
    assert,
  }) => {
    // 2026-12-27T18:30:00.000Z is 2026-12-28 02:30:00+08:00 (already Dec 28 in UTC+8!)
    const nowMs = Date.parse('2026-12-27T18:30:00.000Z')
    const tzPlus8 = 480
    const win = resolveOrganizationTrendsWindow(tzPlus8, nowMs)

    assert.equal(win.tzOffsetMinutes, 480)
    assert.lengthOf(win.buckets, ORGANIZATION_TRENDS_WEEK_COUNT)
    assert.equal((win.endMs - win.startMs) / DAY_MS, 364)

    // Local today in UTC+8 starts at 2026-12-27T16:00:00.000Z and ends exclusively at 2026-12-28T16:00:00.000Z
    assert.equal(win.timeRange.to, '2026-12-28T16:00:00.000Z')

    const latestBucket = win.buckets[51]!
    assert.equal(latestBucket.endDate, '2026-12-28')
    assert.equal(latestBucket.startDate, '2026-12-22')
    assert.equal(latestBucket.bucketEnd, '2026-12-28T16:00:00.000Z')
    assert.equal(
      (latestBucket.bucketEndMs - latestBucket.bucketStartMs) / DAY_MS,
      ORGANIZATION_TRENDS_BUCKET_DAYS
    )

    // Every single bucket spans an exact 7-day contiguous window with zero gaps
    for (let i = 0; i < win.buckets.length; i += 1) {
      const b = win.buckets[i]!
      assert.equal(b.index, i)
      assert.equal(b.bucketEndMs - b.bucketStartMs, 7 * DAY_MS)
      if (i > 0) {
        assert.equal(b.bucketStartMs, win.buckets[i - 1]!.bucketEndMs)
      }
    }

    // Boundary checks around UTC+8 midnight
    assert.equal(win.resolveWeekIndex(win.startMs - 1), -1)
    assert.equal(win.resolveWeekIndex(win.startMs), 0)
    assert.equal(win.resolveWeekIndex(win.startMs + 6 * DAY_MS), 0)
    assert.equal(win.resolveWeekIndex(win.startMs + 7 * DAY_MS), 1)
    // Local today start (2026-12-27T16:00:00Z) maps to week 51; 1ms after endMs is out of range
    assert.equal(win.resolveWeekIndex('2026-12-27T16:00:00.000Z'), 51)
    assert.equal(win.resolveWeekIndex(win.endMs), -1)
  })

  test('deduplicates 7-day activeMemberCount (WAU) across multi-day activity and excludes zero-duration members from perCapitaAgentDurationMs', ({
    assert,
  }) => {
    const nowMs = Date.parse('2026-12-28T10:00:00.000Z')
    const win = resolveOrganizationTrendsWindow(480, nowMs)

    const week50Day0 = new Date(win.buckets[50]!.bucketStartMs).toISOString()
    const week50Day3 = new Date(win.buckets[50]!.bucketStartMs + 3 * DAY_MS).toISOString()

    const week51StartMs = win.buckets[51]!.bucketStartMs
    // Member '101' active on 4 distinct days in week 51 -> MUST count as 1 WAU, not 4!
    const member101Week51Days = [0, 1, 3, 6].map((d) =>
      makePoint({
        bucketStart: new Date(week51StartMs + d * DAY_MS).toISOString(),
        dimensions: { ownerUserId: '101' },
        inputTokens: 10_000,
        outputTokens: 5_000,
        reasoningTokens: 2_000,
        cacheReadTokens: 15_000,
        cacheWriteTokens: 0,
        totalTokens: 30_000,
        totalCostUsd: 0.5,
        cacheSavingsUsd: 0.1,
        requestCount: 4,
        turnCount: 2,
        totalTurnDurationMs: 60_000,
        validTurnDurationCount: 2,
      })
    )

    // Member '102' active in week 51 via historical backfill (durationMs = 0 -> validTurnDurationCount = 0)
    // Counts toward activeMemberCount & perCapitaTokens, MUST NOT dilute perCapitaAgentDurationMs!
    const member102BackfillWeek51 = makePoint({
      bucketStart: new Date(week51StartMs + 2 * DAY_MS).toISOString(),
      dimensions: { ownerUserId: '102' },
      inputTokens: 40_000,
      outputTokens: 20_000,
      reasoningTokens: 5_000,
      cacheReadTokens: 20_000,
      cacheWriteTokens: 0,
      totalTokens: 80_000,
      totalCostUsd: 1.0,
      cacheSavingsUsd: 0.2,
      requestCount: 10,
      turnCount: 5,
      totalTurnDurationMs: 0,
      validTurnDurationCount: 0,
    })

    // Week 50 has 3 distinct active members ('101', '102', '103'), where only '103' has zero-duration backfill
    const week50Rows: TelemetryTimeSeriesPoint[] = [
      makePoint({
        bucketStart: week50Day0,
        dimensions: { ownerUserId: '101' },
        totalTokens: 50_000,
        totalCostUsd: 0.4,
        turnCount: 2,
        totalTurnDurationMs: 100_000,
        validTurnDurationCount: 2,
      }),
      makePoint({
        bucketStart: week50Day3,
        dimensions: { ownerUserId: '102' },
        totalTokens: 70_000,
        totalCostUsd: 0.6,
        turnCount: 3,
        totalTurnDurationMs: 200_000,
        validTurnDurationCount: 3,
      }),
      makePoint({
        bucketStart: week50Day3,
        dimensions: { ownerUserId: '103' },
        totalTokens: 30_000,
        totalCostUsd: 0.2,
        turnCount: 1,
        totalTurnDurationMs: 0,
        validTurnDurationCount: 0,
      }),
    ]

    const result = buildOrganizationTrendsAnalytics({
      window: win,
      memberCount: 5,
      memberDailyRows: [...week50Rows, ...member101Week51Days, member102BackfillWeek51],
      modelDailyRows: [],
      harnessDailyRows: [],
      effortDailyRows: [],
    })

    assert.lengthOf(result.weeklyPoints, 52)

    // Empty weeks have null rates and 0 counts
    const emptyWeek = result.weeklyPoints[0]!
    assert.equal(emptyWeek.totalTokens, 0)
    assert.equal(emptyWeek.activeMemberCount, 0)
    assert.equal(emptyWeek.perCapitaTokens, 0)
    assert.isNull(emptyWeek.avgCostPerTurnUsd)
    assert.isNull(emptyWeek.cacheHitRate)
    assert.isNull(emptyWeek.reasoningShare)
    assert.isNull(emptyWeek.perCapitaAgentDurationMs)

    // Week 50: 3 active members, 2 with reliable duration (100k + 200k = 300k / 2 = 150k ms)
    const week50 = result.weeklyPoints[50]!
    assert.equal(week50.activeMemberCount, 3)
    assert.equal(week50.perCapitaTokens, 50_000) // 150_000 / 3
    assert.equal(week50.activeTurnDurationMemberCount, 2)
    assert.equal(week50.totalTurnDurationMs, 300_000)
    assert.equal(week50.perCapitaAgentDurationMs, 150_000)

    // Week 51: member 101 (4 days * 30k = 120k, 4 * 60k = 240k ms) + member 102 (80k, 0 ms)
    // Distinct WAU = 2 (NOT 5!), activeTurnDurationMemberCount = 1 (member 102 excluded!)
    const week51 = result.weeklyPoints[51]!
    assert.equal(week51.activeMemberCount, 2)
    assert.equal(week51.totalTokens, 200_000)
    assert.equal(week51.perCapitaTokens, 100_000) // 200_000 / 2
    assert.equal(week51.normalOutputTokens, 27_000) // (4*5k + 20k) - (4*2k + 5k) = 40k - 13k
    assert.equal(week51.reasoningTokens, 13_000)
    assert.equal(week51.turnCount, 13) // 4*2 + 5
    assert.equal(week51.estimatedCostUsd, 3.0) // 4*0.5 + 1.0
    assert.equal(week51.avgCostPerTurnUsd, 0.2308) // round(3.0 / 13, 4)
    assert.equal(week51.activeTurnDurationMemberCount, 1)
    assert.equal(week51.totalTurnDurationMs, 240_000)
    assert.equal(week51.perCapitaAgentDurationMs, 240_000) // 240_000 / 1 (not / 2!)

    // Summary checks
    assert.equal(result.summary.memberCount, 5)
    assert.equal(result.summary.annualActiveMemberCount, 3)
    assert.equal(result.summary.latestWeekActiveMemberCount, 2)
    assert.equal(result.summary.peakWeekActiveMemberCount, 3)
    assert.equal(result.summary.totalTokens, 350_000)
    assert.equal(result.summary.estimatedCostUsd, 4.2)
  })

  test('returns null perCapitaAgentDurationMs when active week has only zero-duration backfill turns and 0 summary rates when org is empty', ({
    assert,
  }) => {
    const win = resolveOrganizationTrendsWindow(0, Date.UTC(2026, 6, 15, 12, 0, 0))

    // Empty org summary defaults
    const emptyResult = buildOrganizationTrendsAnalytics({
      window: win,
      memberCount: 2,
      memberDailyRows: [],
      modelDailyRows: [],
      harnessDailyRows: [],
      effortDailyRows: [],
    })
    assert.equal(emptyResult.summary.annualActiveMemberCount, 0)
    assert.isNull(emptyResult.summary.avgCostPerTurnUsd)
    assert.equal(emptyResult.summary.avgCacheHitRate, 0)
    assert.equal(emptyResult.summary.avgReasoningShare, 0)

    // Active week with only zero-duration turns
    const backfillOnly = buildOrganizationTrendsAnalytics({
      window: win,
      memberCount: 2,
      memberDailyRows: [
        makePoint({
          bucketStart: win.buckets[51]!.bucketStart,
          dimensions: { ownerUserId: '1' },
          totalTokens: 25_000,
          totalTurnDurationMs: 0,
          validTurnDurationCount: 0,
        }),
      ],
      modelDailyRows: [],
      harnessDailyRows: [],
      effortDailyRows: [],
    })
    assert.equal(backfillOnly.weeklyPoints[51]!.activeMemberCount, 1)
    assert.equal(backfillOnly.weeklyPoints[51]!.activeTurnDurationMemberCount, 0)
    assert.isNull(backfillOnly.weeklyPoints[51]!.perCapitaAgentDurationMs)
  })

  test('folds tail beyond Top 8 into __other__, preserves pre-folding totalItemCount, and formats reasoningEffort labels', ({
    assert,
  }) => {
    const win = resolveOrganizationTrendsWindow(480, Date.parse('2026-12-28T06:00:00.000Z'))
    const week10DayIso = new Date(win.buckets[10]!.bucketStartMs + 2 * DAY_MS).toISOString()
    const week51DayIso = new Date(win.buckets[51]!.bucketStartMs + 1 * DAY_MS).toISOString()

    // 10 distinct models -> Top 8 kept individually, models 09 & 10 folded into __other__, totalItemCount = 10
    const modelPoints: TelemetryTimeSeriesPoint[] = Array.from({ length: 10 }, (_, idx) => {
      const rankNum = idx + 1
      const factor = 11 - rankNum
      return makePoint({
        bucketStart: idx % 2 === 0 ? week51DayIso : week10DayIso,
        dimensions: { model: `model-${String(rankNum).padStart(2, '0')}` },
        totalTokens: factor * 10_000,
        totalCostUsd: factor * 0.5,
        turnCount: factor * 2,
      })
    })

    const effortKeys = ['max', 'xhigh', 'high', 'medium', 'low', 'minimal', 'none']
    const effortPoints: TelemetryTimeSeriesPoint[] = effortKeys.map((effort, idx) =>
      makePoint({
        bucketStart: new Date(
          win.buckets[51]!.bucketStartMs + (idx % 7) * DAY_MS + 0 * HOUR_MS
        ).toISOString(),
        dimensions: { reasoningEffort: effort },
        totalTokens: (10 - idx) * 5_000,
        totalCostUsd: (10 - idx) * 0.1,
        turnCount: 10 - idx,
      })
    )

    const result = buildOrganizationTrendsAnalytics({
      window: win,
      memberCount: 3,
      memberDailyRows: [],
      modelDailyRows: modelPoints,
      harnessDailyRows: [
        makePoint({
          bucketStart: week51DayIso,
          dimensions: { harness: 'claude-code' },
          totalTokens: 100_000,
          totalCostUsd: 1.25,
          turnCount: 8,
        }),
      ],
      effortDailyRows: effortPoints,
    })

    // Pre-folding distinct counts populate summary
    assert.equal(result.models.totalItemCount, 10)
    assert.equal(result.summary.activeModelCount, 10)
    assert.equal(result.summary.activeHarnessCount, 1)
    assert.equal(result.summary.activeReasoningEffortCount, 7)

    // Top 8 + __other__ = 9 series items
    assert.lengthOf(result.models.series, 9)
    assert.equal(result.models.series[0]?.key, 'model-01')
    assert.equal(result.models.series[7]?.key, 'model-08')
    const otherItem = result.models.series[8]!
    assert.equal(otherItem.key, STACKED_SERIES_OTHER_KEY)
    assert.equal(otherItem.label, '其他')
    assert.isTrue(otherItem.isOther)
    // Tail models: model-09 (factor 2 -> 20k tokens, $1.0, 4 turns) + model-10 (factor 1 -> 10k tokens, $0.5, 2 turns)
    assert.equal(otherItem.totalTokens, 30_000)
    assert.equal(otherItem.estimatedCostUsd, 1.5)
    assert.equal(otherItem.turnCount, 6)

    // Tie-break test on buildOrganizationTrendsStackedSeries (tokens desc -> cost desc -> turns desc -> key asc)
    const tieStacked = buildOrganizationTrendsStackedSeries({
      window: win,
      dimension: 'model',
      topCount: 2,
      points: [
        makePoint({
          bucketStart: week51DayIso,
          dimensions: { model: 'b-cheap' },
          totalTokens: 50_000,
          totalCostUsd: 0.2,
          turnCount: 10,
        }),
        makePoint({
          bucketStart: week51DayIso,
          dimensions: { model: 'a-expensive' },
          totalTokens: 50_000,
          totalCostUsd: 1.5,
          turnCount: 2,
        }),
      ],
    })
    assert.deepEqual(
      tieStacked.series.map((s) => s.key),
      ['a-expensive', 'b-cheap']
    )

    // Human-readable reasoningEffort labels
    assert.equal(formatReasoningEffortLabel('max'), 'Max')
    assert.equal(formatReasoningEffortLabel('xhigh'), 'XHigh')
    assert.equal(formatReasoningEffortLabel('high'), 'High')
    assert.equal(formatReasoningEffortLabel('medium'), 'Medium')
    assert.equal(formatReasoningEffortLabel('low'), 'Low')
    assert.equal(formatReasoningEffortLabel('minimal'), 'Minimal')
    assert.equal(formatReasoningEffortLabel('none'), '无思考')
    assert.deepEqual(
      result.reasoningEfforts.series.map((s) => s.label),
      ['Max', 'XHigh', 'High', 'Medium', 'Low', 'Minimal', '无思考']
    )
  })
})
