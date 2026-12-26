import { test } from '@japa/runner'
import type { TelemetryTimeSeriesPoint } from '@toktaken/shared'
import {
  buildActivityHeatmap,
  OVERVIEW_HEATMAP_DAYS,
  resolveActivityHeatmapWindow,
} from '#services/activity_heatmap_aggregator'
import ModelPricingService from '#services/model_pricing_service'

const DAY_MS = 24 * 60 * 60 * 1000

function makePoint(
  bucketStartMs: number,
  overrides: Partial<TelemetryTimeSeriesPoint> = {}
): TelemetryTimeSeriesPoint {
  return {
    bucketStart: new Date(bucketStartMs).toISOString(),
    dimensions: {},
    eventCount: 1,
    requestCount: 1,
    turnCount: 1,
    errorCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
    totalCostUsd: 0,
    avgLatencyMs: null,
    avgTtftMs: null,
    ...overrides,
  }
}

test.group('activity_heatmap_aggregator', () => {
  const pricing = new ModelPricingService()

  test('resolves exact 365 local calendar days window ending on local today', ({ assert }) => {
    // 2026-06-15 02:30:00 UTC -> UTC+8 is 2026-06-15 10:30:00 local
    const nowMs = Date.parse('2026-06-15T02:30:00.000Z')
    const tzOffsetMinutes = 480
    const win = resolveActivityHeatmapWindow(tzOffsetMinutes, nowMs)

    assert.equal(win.todayStartMs, Date.parse('2026-06-14T16:00:00.000Z'))
    assert.equal(win.timeRange.from, new Date(win.startMs).toISOString())
    assert.equal(win.timeRange.to, '2026-06-15T16:00:00.000Z')
    assert.equal(Date.parse(win.timeRange.to) - Date.parse(win.timeRange.from), 365 * DAY_MS)
  })

  test('zero-fills 365 days and calculates activeDays, longestStreakDays, currentStreakDays, and USD cost', ({
    assert,
  }) => {
    const nowMs = Date.parse('2026-06-15T10:00:00.000Z')
    const tzOffsetMinutes = 0
    const win = resolveActivityHeatmapWindow(tzOffsetMinutes, nowMs)

    // Historical 4-day streak: days 100, 101, 102, 103
    // Current 2-day streak ending today: days 363 (yesterday), 364 (today)
    const activeOffsets = [100, 101, 102, 103, 363, 364]
    const dailySeries: TelemetryTimeSeriesPoint[] = activeOffsets.map((dayIndex, idx) =>
      makePoint(win.startMs + dayIndex * DAY_MS, {
        totalTokens: (idx + 1) * 100_000,
        inputTokens: (idx + 1) * 80_000,
        outputTokens: (idx + 1) * 20_000,
        turnCount: idx + 1,
        requestCount: (idx + 1) * 2,
      })
    )

    const dailyByModelSeries: TelemetryTimeSeriesPoint[] = activeOffsets.map((dayIndex, idx) =>
      makePoint(win.startMs + dayIndex * DAY_MS, {
        dimensions: { model: 'claude-sonnet-4-6' },
        totalTokens: (idx + 1) * 100_000,
        inputTokens: (idx + 1) * 80_000,
        outputTokens: (idx + 1) * 20_000,
      })
    )

    const { days, summary } = buildActivityHeatmap({
      startMs: win.startMs,
      tzOffsetMinutes,
      dailySeries,
      dailyByModelSeries,
      modelPricingService: pricing,
    })

    assert.lengthOf(days, OVERVIEW_HEATMAP_DAYS)
    assert.equal(days[0]?.date, '2025-06-16')
    assert.equal(days[364]?.date, '2026-06-15')
    assert.equal(days[0]?.totalTokens, 0)
    assert.equal(days[364]?.totalTokens, 600_000)
    assert.isAbove(days[364]!.estimatedCostUsd, 0)

    assert.equal(summary.activeDays, 6)
    assert.equal(summary.longestStreakDays, 4)
    assert.equal(summary.currentStreakDays, 2)
    assert.equal(summary.totalTokens, 2_100_000)
    assert.equal(summary.maxDailyTokens, 600_000)
    assert.isAbove(summary.estimatedCostUsd, 0)
  })

  test('sets currentStreakDays to 0 when today has no activity', ({ assert }) => {
    const nowMs = Date.parse('2026-06-15T10:00:00.000Z')
    const win = resolveActivityHeatmapWindow(0, nowMs)

    // Active 3 days ago, 2 days ago, yesterday — but NOT today (index 364)
    const dailySeries: TelemetryTimeSeriesPoint[] = [361, 362, 363].map((dayIndex) =>
      makePoint(win.startMs + dayIndex * DAY_MS, {
        totalTokens: 50_000,
      })
    )

    const { summary } = buildActivityHeatmap({
      startMs: win.startMs,
      tzOffsetMinutes: 0,
      dailySeries,
      dailyByModelSeries: [],
      modelPricingService: pricing,
    })

    assert.equal(summary.activeDays, 3)
    assert.equal(summary.longestStreakDays, 3)
    assert.equal(summary.currentStreakDays, 0)
  })
})
