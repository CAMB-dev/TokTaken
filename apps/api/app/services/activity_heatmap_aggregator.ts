import type {
  OverviewHeatmapDay,
  OverviewHeatmapSummary,
  TelemetryTimeRange,
  TelemetryTimeSeriesPoint,
} from '@toktaken/shared'
import type ModelPricingService from '#services/model_pricing_service'
import type { ModelUsageEntry } from '#services/model_pricing_service'

const DAY_MS = 24 * 60 * 60 * 1000

export const OVERVIEW_HEATMAP_DAYS = 365

export interface ActivityHeatmapWindow {
  generatedAt: string
  startMs: number
  todayStartMs: number
  timeRange: TelemetryTimeRange
}

/**
 * Resolves the trailing 365 local calendar days window ending at local today (inclusive).
 */
export function resolveActivityHeatmapWindow(
  tzOffsetMinutes: number,
  nowMs = Date.now()
): ActivityHeatmapWindow {
  const offsetMs = tzOffsetMinutes * 60_000
  const localTodayStartMs = Math.floor((nowMs + offsetMs) / DAY_MS) * DAY_MS
  const todayStartMs = localTodayStartMs - offsetMs
  const startMs = todayStartMs - (OVERVIEW_HEATMAP_DAYS - 1) * DAY_MS
  const endMs = todayStartMs + DAY_MS

  return {
    generatedAt: new Date(nowMs).toISOString(),
    startMs,
    todayStartMs,
    timeRange: {
      from: new Date(startMs).toISOString(),
      to: new Date(endMs).toISOString(),
    },
  }
}

/**
 * Builds the zero-filled 365-day local calendar activity series along with active-day
 * and streak summaries (`activeDays`, `longestStreakDays`, `currentStreakDays`).
 */
export function buildActivityHeatmap(options: {
  startMs: number
  tzOffsetMinutes: number
  dailySeries: readonly TelemetryTimeSeriesPoint[]
  dailyByModelSeries: readonly TelemetryTimeSeriesPoint[]
  modelPricingService: ModelPricingService
  dayCount?: number
}): {
  days: OverviewHeatmapDay[]
  summary: OverviewHeatmapSummary
} {
  const {
    startMs,
    tzOffsetMinutes,
    dailySeries,
    dailyByModelSeries,
    modelPricingService,
    dayCount = OVERVIEW_HEATMAP_DAYS,
  } = options

  const dailyByBucketMs = new Map<number, TelemetryTimeSeriesPoint>()
  for (const point of dailySeries) {
    const parsedMs = Date.parse(point.bucketStart)
    if (!Number.isNaN(parsedMs)) {
      dailyByBucketMs.set(parsedMs, point)
    }
  }

  const modelEntriesByBucketMs = new Map<number, ModelUsageEntry[]>()
  for (const point of dailyByModelSeries) {
    const parsedMs = Date.parse(point.bucketStart)
    if (Number.isNaN(parsedMs)) continue
    const list = modelEntriesByBucketMs.get(parsedMs) ?? []
    list.push({
      model: point.dimensions.model ?? '',
      usage: {
        inputTokens: point.inputTokens,
        outputTokens: point.outputTokens,
        cacheReadTokens: point.cacheReadTokens,
        cacheWriteTokens: point.cacheWriteTokens,
        cacheWriteByTtl: point.cacheWriteByTtl,
      },
    })
    modelEntriesByBucketMs.set(parsedMs, list)
  }

  const days: OverviewHeatmapDay[] = []
  const allModelEntries: ModelUsageEntry[] = []

  let activeDays = 0
  let longestStreakDays = 0
  let runningStreak = 0
  let totalTokens = 0
  let maxDailyTokens = 0

  for (let index = 0; index < dayCount; index++) {
    const bucketStartMs = startMs + index * DAY_MS
    const point = dailyByBucketMs.get(bucketStartMs)
    const dayModelEntries = modelEntriesByBucketMs.get(bucketStartMs) ?? []
    if (dayModelEntries.length > 0) {
      allModelEntries.push(...dayModelEntries)
    }

    const dayTokens = point?.totalTokens ?? 0
    const dayCost =
      dayModelEntries.length > 0
        ? modelPricingService.estimateUsagesCost(dayModelEntries).estimatedCostUsd
        : 0

    if (dayTokens > 0) {
      activeDays += 1
      runningStreak += 1
      if (runningStreak > longestStreakDays) {
        longestStreakDays = runningStreak
      }
      if (dayTokens > maxDailyTokens) {
        maxDailyTokens = dayTokens
      }
    } else {
      runningStreak = 0
    }

    totalTokens += dayTokens

    days.push({
      date: formatLocalDate(bucketStartMs, tzOffsetMinutes),
      bucketStart: new Date(bucketStartMs).toISOString(),
      totalTokens: dayTokens,
      estimatedCostUsd: dayCost,
      turnCount: point?.turnCount ?? 0,
      requestCount: point?.requestCount ?? 0,
    })
  }

  let currentStreakDays = 0
  for (let index = days.length - 1; index >= 0; index--) {
    if ((days[index]?.totalTokens ?? 0) > 0) {
      currentStreakDays += 1
    } else {
      break
    }
  }

  const estimatedCostUsd =
    allModelEntries.length > 0
      ? modelPricingService.estimateUsagesCost(allModelEntries).estimatedCostUsd
      : 0

  return {
    days,
    summary: {
      activeDays,
      longestStreakDays,
      currentStreakDays,
      totalTokens,
      estimatedCostUsd,
      maxDailyTokens,
    },
  }
}

function formatLocalDate(bucketStartMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(bucketStartMs + tzOffsetMinutes * 60_000)
  const year = shifted.getUTCFullYear()
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
