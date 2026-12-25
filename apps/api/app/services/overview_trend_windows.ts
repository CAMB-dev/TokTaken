import type { OverviewTrendRange, TelemetryTimeRange } from '@toktaken/shared'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

export interface ResolvedOverviewTrendWindow {
  range: OverviewTrendRange
  bucket: '1h' | '1d'
  bucketMs: number
  generatedAt: string
  tzOffsetMinutes: number
  currentStartMs: number
  currentBucketCount: number
  timeRange: TelemetryTimeRange
  previousStartMs: number
  previousBucketCount: number
  previousTimeRange: TelemetryTimeRange
}

function localMidnightUtcMs(
  year: number,
  monthIndex: number,
  day: number,
  offsetMs: number
): number {
  return Date.UTC(year, monthIndex, day) - offsetMs
}

export function formatLocalTrendBucketLabel(
  bucketStartMs: number,
  tzOffsetMinutes: number,
  bucket: '1h' | '1d'
): string {
  const shifted = new Date(bucketStartMs + tzOffsetMinutes * 60_000)
  const year = shifted.getUTCFullYear()
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  if (bucket === '1d') {
    return `${year}-${month}-${day}`
  }
  const hour = String(shifted.getUTCHours()).padStart(2, '0')
  return `${year}-${month}-${day} ${hour}:00`
}

/**
 * Resolves exact local-calendar time ranges and aligned previous-period windows
 * for all 11 overview trend presets. Partial current periods (today, this_week,
 * this_month, this_quarter, this_year) compare against the exact same elapsed
 * duration in the previous period so comparison deltas remain fair.
 */
export function resolveOverviewTrendWindow(
  range: OverviewTrendRange,
  tzOffsetMinutes: number,
  nowMs = Date.now()
): ResolvedOverviewTrendWindow {
  const offsetMs = tzOffsetMinutes * 60_000
  const shiftedNow = new Date(nowMs + offsetMs)
  const year = shiftedNow.getUTCFullYear()
  const month = shiftedNow.getUTCMonth()
  const day = shiftedNow.getUTCDate()
  const hour = shiftedNow.getUTCHours()
  const mondayOffset = (shiftedNow.getUTCDay() + 6) % 7

  const todayStartMs = localMidnightUtcMs(year, month, day, offsetMs)
  const elapsedTodayMs = Math.min(DAY_MS, Math.max(1_000, nowMs - todayStartMs))
  const generatedAt = new Date(nowMs).toISOString()

  const buildResult = (spec: {
    bucket: '1h' | '1d'
    currentStartMs: number
    currentBucketCount: number
    currentEndMs: number
    previousStartMs: number
    previousBucketCount: number
    previousEndMs: number
  }): ResolvedOverviewTrendWindow => ({
    range,
    bucket: spec.bucket,
    bucketMs: spec.bucket === '1h' ? HOUR_MS : DAY_MS,
    generatedAt,
    tzOffsetMinutes,
    currentStartMs: spec.currentStartMs,
    currentBucketCount: spec.currentBucketCount,
    timeRange: {
      from: new Date(spec.currentStartMs).toISOString(),
      to: new Date(spec.currentEndMs).toISOString(),
    },
    previousStartMs: spec.previousStartMs,
    previousBucketCount: spec.previousBucketCount,
    previousTimeRange: {
      from: new Date(spec.previousStartMs).toISOString(),
      to: new Date(spec.previousEndMs).toISOString(),
    },
  })

  switch (range) {
    case 'today': {
      const prevStartMs = todayStartMs - DAY_MS
      return buildResult({
        bucket: '1h',
        currentStartMs: todayStartMs,
        currentBucketCount: hour + 1,
        currentEndMs: todayStartMs + elapsedTodayMs,
        previousStartMs: prevStartMs,
        previousBucketCount: hour + 1,
        previousEndMs: prevStartMs + elapsedTodayMs,
      })
    }

    case 'yesterday': {
      const currentStartMs = todayStartMs - DAY_MS
      const prevStartMs = todayStartMs - 2 * DAY_MS
      return buildResult({
        bucket: '1h',
        currentStartMs,
        currentBucketCount: 24,
        currentEndMs: todayStartMs,
        previousStartMs: prevStartMs,
        previousBucketCount: 24,
        previousEndMs: currentStartMs,
      })
    }

    case 'last_7d': {
      const currentStartMs = todayStartMs - 6 * DAY_MS
      const prevStartMs = currentStartMs - 7 * DAY_MS
      return buildResult({
        bucket: '1d',
        currentStartMs,
        currentBucketCount: 7,
        currentEndMs: todayStartMs + DAY_MS,
        previousStartMs: prevStartMs,
        previousBucketCount: 7,
        previousEndMs: currentStartMs,
      })
    }

    case 'this_week': {
      const weekStartMs = todayStartMs - mondayOffset * DAY_MS
      const dayCount = mondayOffset + 1
      const elapsedSpanMs = mondayOffset * DAY_MS + elapsedTodayMs
      const prevStartMs = weekStartMs - 7 * DAY_MS
      return buildResult({
        bucket: '1d',
        currentStartMs: weekStartMs,
        currentBucketCount: dayCount,
        currentEndMs: weekStartMs + elapsedSpanMs,
        previousStartMs: prevStartMs,
        previousBucketCount: dayCount,
        previousEndMs: prevStartMs + elapsedSpanMs,
      })
    }

    case 'last_week': {
      const thisWeekStartMs = todayStartMs - mondayOffset * DAY_MS
      const currentStartMs = thisWeekStartMs - 7 * DAY_MS
      const prevStartMs = thisWeekStartMs - 14 * DAY_MS
      return buildResult({
        bucket: '1d',
        currentStartMs,
        currentBucketCount: 7,
        currentEndMs: thisWeekStartMs,
        previousStartMs: prevStartMs,
        previousBucketCount: 7,
        previousEndMs: currentStartMs,
      })
    }

    case 'last_30d': {
      const currentStartMs = todayStartMs - 29 * DAY_MS
      const prevStartMs = currentStartMs - 30 * DAY_MS
      return buildResult({
        bucket: '1d',
        currentStartMs,
        currentBucketCount: 30,
        currentEndMs: todayStartMs + DAY_MS,
        previousStartMs: prevStartMs,
        previousBucketCount: 30,
        previousEndMs: currentStartMs,
      })
    }

    case 'this_month': {
      const monthStartMs = localMidnightUtcMs(year, month, 1, offsetMs)
      const dayCount = day
      const elapsedSpanMs = (dayCount - 1) * DAY_MS + elapsedTodayMs
      const prevStartMs = localMidnightUtcMs(year, month - 1, 1, offsetMs)
      const prevMonthDays = Math.round((monthStartMs - prevStartMs) / DAY_MS)
      return buildResult({
        bucket: '1d',
        currentStartMs: monthStartMs,
        currentBucketCount: dayCount,
        currentEndMs: monthStartMs + elapsedSpanMs,
        previousStartMs: prevStartMs,
        previousBucketCount: Math.min(dayCount, prevMonthDays),
        previousEndMs: Math.min(monthStartMs, prevStartMs + elapsedSpanMs),
      })
    }

    case 'last_month': {
      const thisMonthStartMs = localMidnightUtcMs(year, month, 1, offsetMs)
      const currentStartMs = localMidnightUtcMs(year, month - 1, 1, offsetMs)
      const prevStartMs = localMidnightUtcMs(year, month - 2, 1, offsetMs)
      return buildResult({
        bucket: '1d',
        currentStartMs,
        currentBucketCount: Math.round((thisMonthStartMs - currentStartMs) / DAY_MS),
        currentEndMs: thisMonthStartMs,
        previousStartMs: prevStartMs,
        previousBucketCount: Math.round((currentStartMs - prevStartMs) / DAY_MS),
        previousEndMs: currentStartMs,
      })
    }

    case 'this_quarter': {
      const qStartMonth = Math.floor(month / 3) * 3
      const quarterStartMs = localMidnightUtcMs(year, qStartMonth, 1, offsetMs)
      const dayCount = Math.round((todayStartMs - quarterStartMs) / DAY_MS) + 1
      const elapsedSpanMs = (dayCount - 1) * DAY_MS + elapsedTodayMs
      const prevStartMs = localMidnightUtcMs(year, qStartMonth - 3, 1, offsetMs)
      const prevQuarterDays = Math.round((quarterStartMs - prevStartMs) / DAY_MS)
      return buildResult({
        bucket: '1d',
        currentStartMs: quarterStartMs,
        currentBucketCount: dayCount,
        currentEndMs: quarterStartMs + elapsedSpanMs,
        previousStartMs: prevStartMs,
        previousBucketCount: Math.min(dayCount, prevQuarterDays),
        previousEndMs: Math.min(quarterStartMs, prevStartMs + elapsedSpanMs),
      })
    }

    case 'last_quarter': {
      const qStartMonth = Math.floor(month / 3) * 3
      const thisQuarterStartMs = localMidnightUtcMs(year, qStartMonth, 1, offsetMs)
      const currentStartMs = localMidnightUtcMs(year, qStartMonth - 3, 1, offsetMs)
      const prevStartMs = localMidnightUtcMs(year, qStartMonth - 6, 1, offsetMs)
      return buildResult({
        bucket: '1d',
        currentStartMs,
        currentBucketCount: Math.round((thisQuarterStartMs - currentStartMs) / DAY_MS),
        currentEndMs: thisQuarterStartMs,
        previousStartMs: prevStartMs,
        previousBucketCount: Math.round((currentStartMs - prevStartMs) / DAY_MS),
        previousEndMs: currentStartMs,
      })
    }

    case 'this_year': {
      const yearStartMs = localMidnightUtcMs(year, 0, 1, offsetMs)
      const dayCount = Math.round((todayStartMs - yearStartMs) / DAY_MS) + 1
      const elapsedSpanMs = (dayCount - 1) * DAY_MS + elapsedTodayMs
      const prevStartMs = localMidnightUtcMs(year - 1, 0, 1, offsetMs)
      const prevYearDays = Math.round((yearStartMs - prevStartMs) / DAY_MS)
      return buildResult({
        bucket: '1d',
        currentStartMs: yearStartMs,
        currentBucketCount: dayCount,
        currentEndMs: yearStartMs + elapsedSpanMs,
        previousStartMs: prevStartMs,
        previousBucketCount: Math.min(dayCount, prevYearDays),
        previousEndMs: Math.min(yearStartMs, prevStartMs + elapsedSpanMs),
      })
    }
  }
}
