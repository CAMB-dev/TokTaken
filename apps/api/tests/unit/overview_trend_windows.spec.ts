import { test } from '@japa/runner'
import { OVERVIEW_TREND_RANGES } from '@toktaken/shared'
import {
  formatLocalTrendBucketLabel,
  resolveOverviewTrendWindow,
} from '#services/overview_trend_windows'

test.group('resolveOverviewTrendWindow', () => {
  test('resolves all 11 presets cleanly in UTC+8', ({ assert }) => {
    // 2026-03-31 14:30:00 UTC+8 (Tuesday, end of Q1, day 31 of March while Feb 2026 has 28 days)
    const tzOffsetMinutes = 480
    const nowMs = Date.UTC(2026, 2, 31, 6, 30, 0) // 06:30 UTC == 14:30 UTC+8

    const today = resolveOverviewTrendWindow('today', tzOffsetMinutes, nowMs)
    assert.equal(today.bucket, '1h')
    assert.equal(today.currentBucketCount, 15) // 00:00..14:00
    assert.equal(today.previousBucketCount, 15)
    assert.equal(
      formatLocalTrendBucketLabel(today.currentStartMs, tzOffsetMinutes, '1h'),
      '2026-03-31 00:00'
    )
    assert.equal(
      formatLocalTrendBucketLabel(today.previousStartMs, tzOffsetMinutes, '1h'),
      '2026-03-30 00:00'
    )

    const yesterday = resolveOverviewTrendWindow('yesterday', tzOffsetMinutes, nowMs)
    assert.equal(yesterday.bucket, '1h')
    assert.equal(yesterday.currentBucketCount, 24)
    assert.equal(yesterday.previousBucketCount, 24)
    assert.equal(
      formatLocalTrendBucketLabel(yesterday.currentStartMs, tzOffsetMinutes, '1h'),
      '2026-03-30 00:00'
    )
    assert.equal(
      formatLocalTrendBucketLabel(yesterday.previousStartMs, tzOffsetMinutes, '1h'),
      '2026-03-29 00:00'
    )

    const last7d = resolveOverviewTrendWindow('last_7d', tzOffsetMinutes, nowMs)
    assert.equal(last7d.bucket, '1d')
    assert.equal(last7d.currentBucketCount, 7)
    assert.equal(last7d.previousBucketCount, 7)
    assert.equal(
      formatLocalTrendBucketLabel(last7d.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-03-25'
    )
    assert.equal(
      formatLocalTrendBucketLabel(last7d.previousStartMs, tzOffsetMinutes, '1d'),
      '2026-03-18'
    )

    // 2026-03-31 is Tuesday -> ISO week started Monday 2026-03-30 (2 days elapsed)
    const thisWeek = resolveOverviewTrendWindow('this_week', tzOffsetMinutes, nowMs)
    assert.equal(thisWeek.bucket, '1d')
    assert.equal(thisWeek.currentBucketCount, 2)
    assert.equal(thisWeek.previousBucketCount, 2)
    assert.equal(
      formatLocalTrendBucketLabel(thisWeek.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-03-30'
    )
    assert.equal(
      formatLocalTrendBucketLabel(thisWeek.previousStartMs, tzOffsetMinutes, '1d'),
      '2026-03-23'
    )

    const lastWeek = resolveOverviewTrendWindow('last_week', tzOffsetMinutes, nowMs)
    assert.equal(lastWeek.bucket, '1d')
    assert.equal(lastWeek.currentBucketCount, 7)
    assert.equal(lastWeek.previousBucketCount, 7)
    assert.equal(
      formatLocalTrendBucketLabel(lastWeek.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-03-23'
    )
    assert.equal(
      formatLocalTrendBucketLabel(lastWeek.previousStartMs, tzOffsetMinutes, '1d'),
      '2026-03-16'
    )

    const last30d = resolveOverviewTrendWindow('last_30d', tzOffsetMinutes, nowMs)
    assert.equal(last30d.bucket, '1d')
    assert.equal(last30d.currentBucketCount, 30)
    assert.equal(last30d.previousBucketCount, 30)
    assert.equal(
      formatLocalTrendBucketLabel(last30d.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-03-02'
    )

    // March 31 vs February (28 days in 2026) caps previous window cleanly to Feb's 28 days
    const thisMonth = resolveOverviewTrendWindow('this_month', tzOffsetMinutes, nowMs)
    assert.equal(thisMonth.bucket, '1d')
    assert.equal(thisMonth.currentBucketCount, 31)
    assert.equal(thisMonth.previousBucketCount, 28)
    assert.equal(
      formatLocalTrendBucketLabel(thisMonth.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-03-01'
    )
    assert.equal(
      formatLocalTrendBucketLabel(thisMonth.previousStartMs, tzOffsetMinutes, '1d'),
      '2026-02-01'
    )

    const lastMonth = resolveOverviewTrendWindow('last_month', tzOffsetMinutes, nowMs)
    assert.equal(lastMonth.bucket, '1d')
    assert.equal(lastMonth.currentBucketCount, 28) // Feb 2026
    assert.equal(lastMonth.previousBucketCount, 31) // Jan 2026
    assert.equal(
      formatLocalTrendBucketLabel(lastMonth.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-02-01'
    )
    assert.equal(
      formatLocalTrendBucketLabel(lastMonth.previousStartMs, tzOffsetMinutes, '1d'),
      '2026-01-01'
    )

    // Q1 2026 has 31 + 28 + 31 = 90 days; Q4 2025 has 31 + 30 + 31 = 92 days
    const thisQuarter = resolveOverviewTrendWindow('this_quarter', tzOffsetMinutes, nowMs)
    assert.equal(thisQuarter.bucket, '1d')
    assert.equal(thisQuarter.currentBucketCount, 90)
    assert.equal(thisQuarter.previousBucketCount, 90)
    assert.equal(
      formatLocalTrendBucketLabel(thisQuarter.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-01-01'
    )
    assert.equal(
      formatLocalTrendBucketLabel(thisQuarter.previousStartMs, tzOffsetMinutes, '1d'),
      '2025-10-01'
    )

    const lastQuarter = resolveOverviewTrendWindow('last_quarter', tzOffsetMinutes, nowMs)
    assert.equal(lastQuarter.bucket, '1d')
    assert.equal(lastQuarter.currentBucketCount, 92) // Q4 2025
    assert.equal(lastQuarter.previousBucketCount, 92) // Q3 2025
    assert.equal(
      formatLocalTrendBucketLabel(lastQuarter.currentStartMs, tzOffsetMinutes, '1d'),
      '2025-10-01'
    )
    assert.equal(
      formatLocalTrendBucketLabel(lastQuarter.previousStartMs, tzOffsetMinutes, '1d'),
      '2025-07-01'
    )

    const thisYear = resolveOverviewTrendWindow('this_year', tzOffsetMinutes, nowMs)
    assert.equal(thisYear.bucket, '1d')
    assert.equal(thisYear.currentBucketCount, 90)
    assert.equal(thisYear.previousBucketCount, 90)
    assert.equal(
      formatLocalTrendBucketLabel(thisYear.currentStartMs, tzOffsetMinutes, '1d'),
      '2026-01-01'
    )
    assert.equal(
      formatLocalTrendBucketLabel(thisYear.previousStartMs, tzOffsetMinutes, '1d'),
      '2025-01-01'
    )

    // Every canonical range resolves with valid non-empty time ranges
    for (const range of OVERVIEW_TREND_RANGES) {
      const resolved = resolveOverviewTrendWindow(range, tzOffsetMinutes, nowMs)
      assert.isAbove(resolved.currentBucketCount, 0)
      assert.isAbove(resolved.previousBucketCount, 0)
      assert.isAbove(Date.parse(resolved.timeRange.to), Date.parse(resolved.timeRange.from))
      assert.isAbove(
        Date.parse(resolved.previousTimeRange.to),
        Date.parse(resolved.previousTimeRange.from)
      )
    }
  })
})
