import { inject } from '@adonisjs/core'
import type {
  OrganizationLeaderboardDimensionEntry,
  OrganizationLeaderboardMemberEntry,
  OrganizationLeaderboardQueryParams,
  OrganizationLeaderboardRange,
  OrganizationLeaderboardResponse,
  OrganizationLeaderboardSortBy,
  OrganizationLeaderboardStackedPoint,
  OrganizationLeaderboardStackedSegment,
  OrganizationLeaderboardStackedSeries,
  OrganizationLeaderboardStackedSeriesItem,
  OrganizationLeaderboardSummary,
  OrganizationMemberSummary,
  PublicLeaderboardStackedBucket,
  TelemetryBreakdownItem,
  TelemetryFilter,
  TelemetryTimeSeriesPoint,
} from '@toktaken/shared'
import { OrganizationNotFoundException } from '#exceptions/organization_exception'
import OrganizationRepository from '#repositories/organization_repository'
import ModelPricingService, { type ModelUsageEntry } from '#services/model_pricing_service'
import {
  formatLocalTrendBucketLabel,
  resolveOverviewTrendWindow,
  type ResolvedOverviewTrendWindow,
} from '#services/overview_trend_windows'
import {
  CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS,
  STACKED_SERIES_OTHER_KEY,
  STACKED_SERIES_OTHER_LABEL,
  STACKED_SERIES_TOP_COUNT,
} from '#services/public_leaderboard_service'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

const DEFAULT_LEADERBOARD_LIMIT = 100
const MAX_LEADERBOARD_LIMIT = 200
const DIMENSION_BREAKDOWN_LIMIT = 200
const HARNESS_BREAKDOWN_LIMIT = 100
const MODEL_HARNESS_PAIR_LIMIT = 1_000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const RATE_PRECISION = 10_000
const COST_PRECISION = 10_000

function normalizeTzOffsetMinutes(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(-720, Math.min(840, Math.trunc(value)))
}

function roundUsd4(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.round(value * 10_000) / 10_000
}

function clampedRate(numerator: number, denominator: number): number {
  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0 ||
    numerator <= 0
  ) {
    return 0
  }
  return Math.min(1, Math.max(0, numerator / denominator))
}

function pickTopSecondaryByPrimary(rows: readonly TelemetryBreakdownItem[]): Map<string, string> {
  const bestByPrimary = new Map<string, { secondaryKey: string; totalTokens: number }>()
  for (const row of rows) {
    const primaryKey = row.key
    const secondaryKey = row.secondaryKey?.trim()
    if (!primaryKey || !secondaryKey || row.totalTokens <= 0) continue

    const existing = bestByPrimary.get(primaryKey)
    if (
      !existing ||
      row.totalTokens > existing.totalTokens ||
      (row.totalTokens === existing.totalTokens &&
        secondaryKey.localeCompare(existing.secondaryKey) < 0)
    ) {
      bestByPrimary.set(primaryKey, { secondaryKey, totalTokens: row.totalTokens })
    }
  }

  const result = new Map<string, string>()
  for (const [primaryKey, entry] of bestByPrimary.entries()) {
    result.set(primaryKey, entry.secondaryKey)
  }
  return result
}

function buildCostByKeyFromModelPairs(
  pairRows: readonly TelemetryBreakdownItem[],
  modelPricingService: ModelPricingService,
  options: { keySide: 'primary' | 'secondary' } = { keySide: 'primary' }
): Map<string, number> {
  const usagesByKey = new Map<string, ModelUsageEntry[]>()

  for (const row of pairRows) {
    const groupKey =
      options.keySide === 'primary' ? row.key.trim() : (row.secondaryKey?.trim() ?? '')
    const modelKey =
      options.keySide === 'primary' ? (row.secondaryKey?.trim() ?? '') : row.key.trim()
    if (!groupKey || !modelKey || (row.totalTokens <= 0 && row.requestCount <= 0)) continue

    let list = usagesByKey.get(groupKey)
    if (!list) {
      list = []
      usagesByKey.set(groupKey, list)
    }
    list.push({
      model: modelKey,
      usage: {
        inputTokens: row.inputTokens,
        outputTokens: row.outputTokens,
        cacheReadTokens: row.cacheReadTokens,
        cacheWriteTokens: row.cacheWriteTokens,
        cacheWriteByTtl: row.cacheWriteByTtl,
      },
    })
  }

  const costByKey = new Map<string, number>()
  for (const [key, usages] of usagesByKey.entries()) {
    costByKey.set(key, modelPricingService.estimateUsagesCost(usages).estimatedCostUsd)
  }
  return costByKey
}

interface MemberCandidate {
  member: OrganizationMemberSummary
  totalTokens: number
  inputTokens: number
  outputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  topModel: string | null
  topHarness: string | null
  cacheEligible: boolean
}

function readMemberSortScore(
  candidate: MemberCandidate,
  sortBy: OrganizationLeaderboardSortBy
): number {
  switch (sortBy) {
    case 'cost':
      return Math.round(candidate.estimatedCostUsd * COST_PRECISION)
    case 'turns':
      return candidate.turnCount
    case 'reasoningTokens':
      return candidate.reasoningTokens
    case 'cacheHitRate':
      return Math.round(candidate.cacheHitRate * RATE_PRECISION)
    case 'tokens':
    default:
      return candidate.totalTokens
  }
}

/**
 * Pure aggregator building organization member leaderboard entries, viewer entry,
 * and organization summary from control-plane member metadata and storage-agnostic breakdown rows.
 */
export function buildOrganizationLeaderboardMembers(options: {
  members: readonly OrganizationMemberSummary[]
  userBreakdowns: readonly TelemetryBreakdownItem[]
  userModelBreakdowns: readonly TelemetryBreakdownItem[]
  userHarnessBreakdowns: readonly TelemetryBreakdownItem[]
  modelPricingService: ModelPricingService
  viewerUserId: number
  sortBy: OrganizationLeaderboardSortBy
  limit: number
}): {
  summary: OrganizationLeaderboardSummary
  entries: OrganizationLeaderboardMemberEntry[]
  viewerEntry: OrganizationLeaderboardMemberEntry | null
} {
  const {
    members,
    userBreakdowns,
    userModelBreakdowns,
    userHarnessBreakdowns,
    modelPricingService,
    viewerUserId,
    sortBy,
    limit,
  } = options

  const memberByIdKey = new Map<string, OrganizationMemberSummary>()
  for (const member of members) {
    memberByIdKey.set(String(member.userId), member)
  }

  const topModelByUser = pickTopSecondaryByPrimary(userModelBreakdowns)
  const topHarnessByUser = pickTopSecondaryByPrimary(userHarnessBreakdowns)
  const needsFallbackCost = userBreakdowns.some((row) => typeof row.totalCostUsd !== 'number')
  const costByUser = needsFallbackCost
    ? buildCostByKeyFromModelPairs(userModelBreakdowns, modelPricingService, {
        keySide: 'primary',
      })
    : null

  const candidates: MemberCandidate[] = []
  let sumTotalTokens = 0
  let sumEstimatedCostUsd = 0
  let sumTurnCount = 0
  let sumRequestCount = 0
  let sumReasoningTokens = 0
  let sumInputTokens = 0
  let sumCacheReadTokens = 0

  for (const row of userBreakdowns) {
    const member = memberByIdKey.get(row.key)
    const totalTokens = Math.max(0, row.totalTokens)
    if (!member || totalTokens <= 0) continue

    const inputTokens = Math.max(0, row.inputTokens)
    const outputTokens = Math.max(0, row.outputTokens)
    const reasoningTokens = Math.min(outputTokens, Math.max(0, row.reasoningTokens))
    const cacheReadTokens = Math.max(0, row.cacheReadTokens)
    const estimatedCostUsd =
      typeof row.totalCostUsd === 'number'
        ? Math.max(0, row.totalCostUsd)
        : Math.max(0, costByUser?.get(row.key) ?? 0)
    const turnCount = Math.max(0, row.turnCount)
    const requestCount = Math.max(0, row.requestCount)
    const cacheDenom = inputTokens + cacheReadTokens

    sumTotalTokens += totalTokens
    sumEstimatedCostUsd += estimatedCostUsd
    sumTurnCount += turnCount
    sumRequestCount += requestCount
    sumReasoningTokens += reasoningTokens
    sumInputTokens += inputTokens
    sumCacheReadTokens += cacheReadTokens

    candidates.push({
      member,
      totalTokens,
      inputTokens,
      outputTokens,
      reasoningTokens,
      cacheReadTokens,
      estimatedCostUsd,
      turnCount,
      requestCount,
      cacheHitRate: clampedRate(cacheReadTokens, cacheDenom),
      reasoningShare: clampedRate(reasoningTokens, outputTokens),
      topModel: topModelByUser.get(row.key) ?? null,
      topHarness: topHarnessByUser.get(row.key) ?? null,
      cacheEligible: cacheDenom >= CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS,
    })
  }

  const hasEligibleForCache =
    sortBy === 'cacheHitRate' && candidates.some((item) => item.cacheEligible)

  candidates.sort((a, b) => {
    if (hasEligibleForCache && a.cacheEligible !== b.cacheEligible) {
      return a.cacheEligible ? -1 : 1
    }

    const scoreDiff = readMemberSortScore(b, sortBy) - readMemberSortScore(a, sortBy)
    if (scoreDiff !== 0) return scoreDiff

    if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens
    if (b.estimatedCostUsd !== a.estimatedCostUsd) return b.estimatedCostUsd - a.estimatedCostUsd
    if (b.turnCount !== a.turnCount) return b.turnCount - a.turnCount
    return a.member.displayName.localeCompare(b.member.displayName)
  })

  let prevScoreKey: string | null = null
  let currentRank = 0

  const allRanked: OrganizationLeaderboardMemberEntry[] = candidates.map((item, index) => {
    const scoreKey = `${hasEligibleForCache ? Number(item.cacheEligible) : 1}:${readMemberSortScore(item, sortBy)}`
    if (prevScoreKey === null || scoreKey !== prevScoreKey) {
      currentRank = index + 1
      prevScoreKey = scoreKey
    }

    return {
      rank: currentRank,
      userId: item.member.userId,
      displayName: item.member.displayName,
      initials: item.member.initials,
      avatarUrl: item.member.avatarUrl,
      role: item.member.role,
      totalTokens: item.totalTokens,
      outputTokens: item.outputTokens,
      reasoningTokens: item.reasoningTokens,
      estimatedCostUsd: item.estimatedCostUsd,
      turnCount: item.turnCount,
      requestCount: item.requestCount,
      cacheHitRate: item.cacheHitRate,
      reasoningShare: item.reasoningShare,
      tokenShare: clampedRate(item.totalTokens, sumTotalTokens),
      costShare: clampedRate(item.estimatedCostUsd, sumEstimatedCostUsd),
      topModel: item.topModel,
      topHarness: item.topHarness,
    }
  })

  const viewerEntry = allRanked.find((entry) => entry.userId === viewerUserId) ?? null

  return {
    summary: {
      memberCount: members.length,
      activeMemberCount: allRanked.length,
      totalTokens: sumTotalTokens,
      estimatedCostUsd: roundUsd4(sumEstimatedCostUsd),
      turnCount: sumTurnCount,
      requestCount: sumRequestCount,
      reasoningTokens: sumReasoningTokens,
      avgCacheHitRate: clampedRate(sumCacheReadTokens, sumInputTokens + sumCacheReadTokens),
    },
    entries: allRanked.slice(0, limit),
    viewerEntry,
  }
}

interface DimensionCandidate {
  key: string
  label: string
  totalTokens: number
  inputTokens: number
  outputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  estimatedCostUsd: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  memberCount: number
  topCompanion: string | null
  cacheEligible: boolean
}

function readDimensionSortScore(
  candidate: DimensionCandidate,
  sortBy: OrganizationLeaderboardSortBy
): number {
  switch (sortBy) {
    case 'cost':
      return Math.round(candidate.estimatedCostUsd * COST_PRECISION)
    case 'turns':
      return candidate.turnCount
    case 'reasoningTokens':
      return candidate.reasoningTokens
    case 'cacheHitRate':
      return Math.round(candidate.cacheHitRate * RATE_PRECISION)
    case 'tokens':
    default:
      return candidate.totalTokens
  }
}

function buildCompanionMaps(modelHarnessBreakdowns: readonly TelemetryBreakdownItem[]): {
  topHarnessByModel: Map<string, string>
  topModelByHarness: Map<string, string>
} {
  const bestHarnessByModel = new Map<string, { companion: string; totalTokens: number }>()
  const bestModelByHarness = new Map<string, { companion: string; totalTokens: number }>()

  for (const row of modelHarnessBreakdowns) {
    const modelKey = row.key.trim()
    const harnessKey = row.secondaryKey?.trim() ?? ''
    if (!modelKey || !harnessKey || row.totalTokens <= 0) continue

    const curHarness = bestHarnessByModel.get(modelKey)
    if (
      !curHarness ||
      row.totalTokens > curHarness.totalTokens ||
      (row.totalTokens === curHarness.totalTokens &&
        harnessKey.localeCompare(curHarness.companion) < 0)
    ) {
      bestHarnessByModel.set(modelKey, { companion: harnessKey, totalTokens: row.totalTokens })
    }

    const curModel = bestModelByHarness.get(harnessKey)
    if (
      !curModel ||
      row.totalTokens > curModel.totalTokens ||
      (row.totalTokens === curModel.totalTokens && modelKey.localeCompare(curModel.companion) < 0)
    ) {
      bestModelByHarness.set(harnessKey, { companion: modelKey, totalTokens: row.totalTokens })
    }
  }

  const topHarnessByModel = new Map<string, string>()
  for (const [k, v] of bestHarnessByModel.entries()) {
    topHarnessByModel.set(k, v.companion)
  }

  const topModelByHarness = new Map<string, string>()
  for (const [k, v] of bestModelByHarness.entries()) {
    topModelByHarness.set(k, v.companion)
  }

  return { topHarnessByModel, topModelByHarness }
}

function countDistinctMembersByDimension(
  userDimensionBreakdowns: readonly TelemetryBreakdownItem[],
  memberUserIds: ReadonlySet<string>
): Map<string, number> {
  const membersByDim = new Map<string, Set<string>>()
  for (const row of userDimensionBreakdowns) {
    const userKey = row.key
    const dimKey = row.secondaryKey?.trim() ?? ''
    if (!dimKey || !memberUserIds.has(userKey) || row.totalTokens <= 0) continue
    let set = membersByDim.get(dimKey)
    if (!set) {
      set = new Set<string>()
      membersByDim.set(dimKey, set)
    }
    set.add(userKey)
  }

  const counts = new Map<string, number>()
  for (const [dimKey, set] of membersByDim.entries()) {
    counts.set(dimKey, set.size)
  }
  return counts
}

/**
 * Pure aggregator building competition-ranked model or harness entries for an organization,
 * including model-attributed USD cost and distinct member count.
 */
export function buildOrganizationLeaderboardDimensionRankings(options: {
  dimension: 'model' | 'harness'
  dimensionBreakdowns: readonly TelemetryBreakdownItem[]
  userDimensionBreakdowns: readonly TelemetryBreakdownItem[]
  modelHarnessBreakdowns: readonly TelemetryBreakdownItem[]
  memberUserIds: ReadonlySet<string>
  topCompanionByKey: ReadonlyMap<string, string>
  modelPricingService: ModelPricingService
  sortBy: OrganizationLeaderboardSortBy
  limit: number
}): OrganizationLeaderboardDimensionEntry[] {
  const {
    dimension,
    dimensionBreakdowns,
    userDimensionBreakdowns,
    modelHarnessBreakdowns,
    memberUserIds,
    topCompanionByKey,
    modelPricingService,
    sortBy,
    limit,
  } = options

  const memberCounts = countDistinctMembersByDimension(userDimensionBreakdowns, memberUserIds)
  const needsFallbackCost = dimensionBreakdowns.some((row) => typeof row.totalCostUsd !== 'number')
  const costByHarness =
    dimension === 'harness' && needsFallbackCost
      ? buildCostByKeyFromModelPairs(modelHarnessBreakdowns, modelPricingService, {
          keySide: 'secondary',
        })
      : null

  const candidates: DimensionCandidate[] = []
  let sumTotalTokens = 0
  let sumEstimatedCostUsd = 0

  for (const row of dimensionBreakdowns) {
    const key = row.key.trim()
    const totalTokens = Math.max(0, row.totalTokens)
    if (!key || totalTokens <= 0) continue

    const inputTokens = Math.max(0, row.inputTokens)
    const outputTokens = Math.max(0, row.outputTokens)
    const reasoningTokens = Math.min(outputTokens, Math.max(0, row.reasoningTokens))
    const cacheReadTokens = Math.max(0, row.cacheReadTokens)
    const turnCount = Math.max(0, row.turnCount)
    const requestCount = Math.max(0, row.requestCount)
    const cacheDenom = inputTokens + cacheReadTokens
    const estimatedCostUsd =
      typeof row.totalCostUsd === 'number'
        ? Math.max(0, row.totalCostUsd)
        : dimension === 'model'
          ? Math.max(
              0,
              modelPricingService.estimateUsageCost(key, {
                inputTokens: row.inputTokens,
                outputTokens: row.outputTokens,
                cacheReadTokens: row.cacheReadTokens,
                cacheWriteTokens: row.cacheWriteTokens,
                cacheWriteByTtl: row.cacheWriteByTtl,
              }).estimatedCostUsd
            )
          : Math.max(0, costByHarness?.get(key) ?? 0)

    sumTotalTokens += totalTokens
    sumEstimatedCostUsd += estimatedCostUsd

    candidates.push({
      key,
      label: row.label?.trim() || key,
      totalTokens,
      inputTokens,
      outputTokens,
      reasoningTokens,
      cacheReadTokens,
      estimatedCostUsd,
      turnCount,
      requestCount,
      cacheHitRate: clampedRate(cacheReadTokens, cacheDenom),
      reasoningShare: clampedRate(reasoningTokens, outputTokens),
      memberCount: memberCounts.get(key) ?? 0,
      topCompanion: topCompanionByKey.get(key) ?? null,
      cacheEligible: cacheDenom >= CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS,
    })
  }

  const hasEligibleForCache =
    sortBy === 'cacheHitRate' && candidates.some((item) => item.cacheEligible)

  candidates.sort((a, b) => {
    if (hasEligibleForCache && a.cacheEligible !== b.cacheEligible) {
      return a.cacheEligible ? -1 : 1
    }

    const scoreDiff = readDimensionSortScore(b, sortBy) - readDimensionSortScore(a, sortBy)
    if (scoreDiff !== 0) return scoreDiff

    if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens
    if (b.estimatedCostUsd !== a.estimatedCostUsd) return b.estimatedCostUsd - a.estimatedCostUsd
    if (b.turnCount !== a.turnCount) return b.turnCount - a.turnCount
    return a.key.localeCompare(b.key)
  })

  let prevScoreKey: string | null = null
  let currentRank = 0

  return candidates.slice(0, limit).map((item, index) => {
    const scoreKey = `${hasEligibleForCache ? Number(item.cacheEligible) : 1}:${readDimensionSortScore(item, sortBy)}`
    if (prevScoreKey === null || scoreKey !== prevScoreKey) {
      currentRank = index + 1
      prevScoreKey = scoreKey
    }

    return {
      rank: currentRank,
      key: item.key,
      label: item.label,
      totalTokens: item.totalTokens,
      outputTokens: item.outputTokens,
      reasoningTokens: item.reasoningTokens,
      estimatedCostUsd: item.estimatedCostUsd,
      turnCount: item.turnCount,
      requestCount: item.requestCount,
      cacheHitRate: item.cacheHitRate,
      reasoningShare: item.reasoningShare,
      tokenShare: clampedRate(item.totalTokens, sumTotalTokens),
      costShare: clampedRate(item.estimatedCostUsd, sumEstimatedCostUsd),
      memberCount: item.memberCount,
      topCompanion: item.topCompanion,
    }
  })
}

interface StackedBucketSlots {
  bucket: PublicLeaderboardStackedBucket
  slotStartsMs: number[]
  resolveSlotIndex: (timestampMs: number) => number
}

function buildStackedBucketSlots(
  range: OrganizationLeaderboardRange,
  window: ResolvedOverviewTrendWindow
): StackedBucketSlots {
  if (range === 'today') {
    const slotStartsMs = Array.from(
      { length: 24 },
      (_, idx) => window.currentStartMs + idx * HOUR_MS
    )
    return {
      bucket: '1h',
      slotStartsMs,
      resolveSlotIndex: (tsMs) => {
        const idx = Math.floor((tsMs - window.currentStartMs) / HOUR_MS)
        return idx >= 0 && idx < 24 ? idx : -1
      },
    }
  }

  if (range === 'this_year') {
    const dayCount = Math.max(1, window.currentBucketCount)
    const offsetMs = window.tzOffsetMinutes * 60_000
    const slotStartsMs: number[] = []
    const weekStartToSlot = new Map<number, number>()
    const dayIndexToSlot: number[] = Array.from({ length: dayCount }, () => -1)

    for (let dayIdx = 0; dayIdx < dayCount; dayIdx += 1) {
      const dayStartMs = window.currentStartMs + dayIdx * DAY_MS
      const shifted = new Date(dayStartMs + offsetMs)
      const mondayOffset = (shifted.getUTCDay() + 6) % 7
      const weekStartMs = Math.max(window.currentStartMs, dayStartMs - mondayOffset * DAY_MS)
      let slotIdx = weekStartToSlot.get(weekStartMs)
      if (slotIdx === undefined) {
        slotIdx = slotStartsMs.length
        slotStartsMs.push(weekStartMs)
        weekStartToSlot.set(weekStartMs, slotIdx)
      }
      dayIndexToSlot[dayIdx] = slotIdx
    }

    return {
      bucket: '1w',
      slotStartsMs,
      resolveSlotIndex: (tsMs) => {
        const dayIdx = Math.floor((tsMs - window.currentStartMs) / DAY_MS)
        if (dayIdx < 0 || dayIdx >= dayIndexToSlot.length) return -1
        return dayIndexToSlot[dayIdx] ?? -1
      },
    }
  }

  const dayCount = Math.max(1, window.currentBucketCount)
  const slotStartsMs = Array.from(
    { length: dayCount },
    (_, idx) => window.currentStartMs + idx * DAY_MS
  )
  return {
    bucket: '1d',
    slotStartsMs,
    resolveSlotIndex: (tsMs) => {
      const idx = Math.floor((tsMs - window.currentStartMs) / DAY_MS)
      return idx >= 0 && idx < dayCount ? idx : -1
    },
  }
}

interface RawSegmentAcc {
  totalTokens: number
  estimatedCostUsd: number
  turnCount: number
  reasoningTokens: number
}

/**
 * Pure aggregator converting grouped organization time-series points into zero-filled
 * stacked buckets (`1h` for today, `1d` for 7d/30d, `1w` Monday-aligned weeks for this_year)
 * with model-attributed USD cost per bucket and segment.
 */
export function buildOrganizationLeaderboardStackedSeries(options: {
  range: OrganizationLeaderboardRange
  window: ResolvedOverviewTrendWindow
  dimension: 'model' | 'harness'
  points: readonly TelemetryTimeSeriesPoint[]
  costAttributionPoints?: readonly TelemetryTimeSeriesPoint[]
  modelPricingService: ModelPricingService
  sortBy: OrganizationLeaderboardSortBy
  labelByKey?: ReadonlyMap<string, string>
  topCount?: number
}): OrganizationLeaderboardStackedSeries {
  const {
    range,
    window,
    dimension,
    points: rawPoints,
    costAttributionPoints,
    modelPricingService,
    sortBy,
    labelByKey,
  } = options
  const topCount = Math.max(1, options.topCount ?? STACKED_SERIES_TOP_COUNT)
  const slots = buildStackedBucketSlots(range, window)

  const perSlotMaps: Array<Map<string, RawSegmentAcc>> = slots.slotStartsMs.map(() => new Map())
  const globalTotals = new Map<string, RawSegmentAcc>()

  const hasExplicitHarnessCostAttribution = Boolean(
    dimension === 'harness' && costAttributionPoints && costAttributionPoints.length > 0
  )

  for (const row of rawPoints) {
    const dimKey = (row.dimensions[dimension] ?? '').trim()
    if (!dimKey) continue

    const tsMs = Date.parse(row.bucketStart)
    if (!Number.isFinite(tsMs)) continue
    const slotIdx = slots.resolveSlotIndex(tsMs)
    if (slotIdx < 0) continue

    const totalTokens = Math.max(0, row.totalTokens)
    const turnCount = Math.max(0, row.turnCount ?? 0)
    const outputTokens = Math.max(0, row.outputTokens)
    const reasoningTokens = Math.min(outputTokens, Math.max(0, row.reasoningTokens))
    const hasPointMaterializedCost = typeof row.cacheSavingsUsd === 'number' || row.totalCostUsd > 0
    const estimatedCostUsd = hasExplicitHarnessCostAttribution
      ? 0
      : hasPointMaterializedCost
        ? Math.max(0, row.totalCostUsd)
        : dimension === 'model'
          ? Math.max(
              0,
              modelPricingService.estimateUsageCost(dimKey, {
                inputTokens: row.inputTokens,
                outputTokens: row.outputTokens,
                cacheReadTokens: row.cacheReadTokens,
                cacheWriteTokens: row.cacheWriteTokens,
                cacheWriteByTtl: row.cacheWriteByTtl,
              }).estimatedCostUsd
            )
          : Math.max(0, row.totalCostUsd)

    if (totalTokens <= 0 && turnCount <= 0 && reasoningTokens <= 0 && estimatedCostUsd <= 0) {
      continue
    }

    const slotMap = perSlotMaps[slotIdx]!
    const existing = slotMap.get(dimKey)
    if (existing) {
      existing.totalTokens += totalTokens
      existing.estimatedCostUsd += estimatedCostUsd
      existing.turnCount += turnCount
      existing.reasoningTokens += reasoningTokens
    } else {
      slotMap.set(dimKey, { totalTokens, estimatedCostUsd, turnCount, reasoningTokens })
    }

    const global = globalTotals.get(dimKey)
    if (global) {
      global.totalTokens += totalTokens
      global.estimatedCostUsd += estimatedCostUsd
      global.turnCount += turnCount
      global.reasoningTokens += reasoningTokens
    } else {
      globalTotals.set(dimKey, { totalTokens, estimatedCostUsd, turnCount, reasoningTokens })
    }
  }

  if (dimension === 'harness' && costAttributionPoints && costAttributionPoints.length > 0) {
    for (const row of costAttributionPoints) {
      const harnessKey = (row.dimensions.harness ?? '').trim()
      const modelKey = (row.dimensions.model ?? '').trim()
      if (!harnessKey || !modelKey) continue

      const tsMs = Date.parse(row.bucketStart)
      if (!Number.isFinite(tsMs)) continue
      const slotIdx = slots.resolveSlotIndex(tsMs)
      if (slotIdx < 0) continue

      const estimatedCostUsd = Math.max(
        0,
        modelPricingService.estimateUsageCost(modelKey, {
          inputTokens: row.inputTokens,
          outputTokens: row.outputTokens,
          cacheReadTokens: row.cacheReadTokens,
          cacheWriteTokens: row.cacheWriteTokens,
          cacheWriteByTtl: row.cacheWriteByTtl,
        }).estimatedCostUsd
      )
      if (estimatedCostUsd <= 0) continue

      const slotMap = perSlotMaps[slotIdx]!
      const existing = slotMap.get(harnessKey)
      if (existing) {
        existing.estimatedCostUsd += estimatedCostUsd
      } else {
        slotMap.set(harnessKey, {
          totalTokens: 0,
          estimatedCostUsd,
          turnCount: 0,
          reasoningTokens: 0,
        })
      }

      const global = globalTotals.get(harnessKey)
      if (global) {
        global.estimatedCostUsd += estimatedCostUsd
      } else {
        globalTotals.set(harnessKey, {
          totalTokens: 0,
          estimatedCostUsd,
          turnCount: 0,
          reasoningTokens: 0,
        })
      }
    }
  }

  const rankedKeys = Array.from(globalTotals.entries()).sort(([keyA, a], [keyB, b]) => {
    if (sortBy === 'cost' && b.estimatedCostUsd !== a.estimatedCostUsd) {
      return b.estimatedCostUsd - a.estimatedCostUsd
    }
    if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens
    if (b.estimatedCostUsd !== a.estimatedCostUsd) return b.estimatedCostUsd - a.estimatedCostUsd
    if (b.turnCount !== a.turnCount) return b.turnCount - a.turnCount
    return keyA.localeCompare(keyB)
  })

  const topEntries = rankedKeys.slice(0, topCount)
  const tailEntries = rankedKeys.slice(topCount)
  const topKeySet = new Set(topEntries.map(([key]) => key))

  const series: OrganizationLeaderboardStackedSeriesItem[] = topEntries.map(([key, acc]) => ({
    key,
    label: labelByKey?.get(key) || key,
    totalTokens: acc.totalTokens,
    estimatedCostUsd: roundUsd4(acc.estimatedCostUsd),
  }))

  let otherTotalTokens = 0
  let otherEstimatedCostUsd = 0
  let hasOtherActivity = false
  for (const [, acc] of tailEntries) {
    otherTotalTokens += acc.totalTokens
    otherEstimatedCostUsd += acc.estimatedCostUsd
    if (
      acc.totalTokens > 0 ||
      acc.estimatedCostUsd > 0 ||
      acc.turnCount > 0 ||
      acc.reasoningTokens > 0
    ) {
      hasOtherActivity = true
    }
  }

  if (hasOtherActivity) {
    series.push({
      key: STACKED_SERIES_OTHER_KEY,
      label: STACKED_SERIES_OTHER_LABEL,
      isOther: true,
      totalTokens: otherTotalTokens,
      estimatedCostUsd: roundUsd4(otherEstimatedCostUsd),
    })
  }

  const labelFormatBucket: '1h' | '1d' = slots.bucket === '1h' ? '1h' : '1d'
  const points: OrganizationLeaderboardStackedPoint[] = slots.slotStartsMs.map(
    (slotStartMs, idx) => {
      const slotMap = perSlotMaps[idx]!
      const otherAcc: RawSegmentAcc = {
        totalTokens: 0,
        estimatedCostUsd: 0,
        turnCount: 0,
        reasoningTokens: 0,
      }

      for (const [key, acc] of slotMap.entries()) {
        if (!topKeySet.has(key)) {
          otherAcc.totalTokens += acc.totalTokens
          otherAcc.estimatedCostUsd += acc.estimatedCostUsd
          otherAcc.turnCount += acc.turnCount
          otherAcc.reasoningTokens += acc.reasoningTokens
        }
      }

      const segments: OrganizationLeaderboardStackedSegment[] = []
      let bucketTotalTokens = 0
      let bucketEstimatedCostUsd = 0
      let bucketTurnCount = 0
      let bucketReasoningTokens = 0

      for (const item of series) {
        const acc = item.isOther ? otherAcc : slotMap.get(item.key)
        if (
          !acc ||
          (acc.totalTokens <= 0 &&
            acc.estimatedCostUsd <= 0 &&
            acc.turnCount <= 0 &&
            acc.reasoningTokens <= 0)
        ) {
          continue
        }
        const segCost = roundUsd4(acc.estimatedCostUsd)
        segments.push({
          key: item.key,
          totalTokens: acc.totalTokens,
          estimatedCostUsd: segCost,
          turnCount: acc.turnCount,
          reasoningTokens: acc.reasoningTokens,
        })
        bucketTotalTokens += acc.totalTokens
        bucketEstimatedCostUsd += segCost
        bucketTurnCount += acc.turnCount
        bucketReasoningTokens += acc.reasoningTokens
      }

      return {
        bucketStart: new Date(slotStartMs).toISOString(),
        label: formatLocalTrendBucketLabel(slotStartMs, window.tzOffsetMinutes, labelFormatBucket),
        totalTokens: bucketTotalTokens,
        estimatedCostUsd: roundUsd4(bucketEstimatedCostUsd),
        turnCount: bucketTurnCount,
        reasoningTokens: bucketReasoningTokens,
        segments,
      }
    }
  )

  return {
    bucket: slots.bucket,
    series,
    points,
  }
}

/**
 * Storage-agnostic service for internal Organization Leaderboard (`/org/:slug/rankings`).
 *
 * Enforces organization membership via `OrganizationRepository` and queries `TelemetryStoreContract`
 * strictly with explicit `ownerUserIds` so the analytical plane remains 100% Apache Doris ready.
 */
@inject()
export default class OrganizationLeaderboardService {
  constructor(
    private readonly organizationRepository: OrganizationRepository,
    private readonly telemetryStore: TelemetryStoreContract,
    private readonly modelPricingService: ModelPricingService
  ) {}

  async getLeaderboard(
    userId: number,
    organizationId: number,
    params: OrganizationLeaderboardQueryParams = {}
  ): Promise<OrganizationLeaderboardResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const range: OrganizationLeaderboardRange = params.range ?? 'last_7d'
    const sortBy: OrganizationLeaderboardSortBy = params.sortBy ?? 'tokens'
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const limit = Math.max(
      1,
      Math.min(MAX_LEADERBOARD_LIMIT, Math.trunc(params.limit ?? DEFAULT_LEADERBOARD_LIMIT))
    )

    const window = resolveOverviewTrendWindow(range, tzOffsetMinutes)
    const members = await this.organizationRepository.listMembers(organizationId)

    if (members.length === 0) {
      const emptyModelSeries = buildOrganizationLeaderboardStackedSeries({
        range,
        window,
        dimension: 'model',
        points: [],
        modelPricingService: this.modelPricingService,
        sortBy,
      })
      const emptyHarnessSeries = buildOrganizationLeaderboardStackedSeries({
        range,
        window,
        dimension: 'harness',
        points: [],
        modelPricingService: this.modelPricingService,
        sortBy,
      })

      return {
        organization: {
          id: organization.id,
          slug: organization.slug,
          name: organization.name,
          avatarUrl: organization.avatarUrl,
          role: organization.role,
          memberCount: organization.memberCount,
        },
        range,
        sortBy,
        generatedAt: window.generatedAt,
        tzOffsetMinutes,
        timeRange: window.timeRange,
        summary: {
          memberCount: 0,
          activeMemberCount: 0,
          totalTokens: 0,
          estimatedCostUsd: 0,
          turnCount: 0,
          requestCount: 0,
          reasoningTokens: 0,
          avgCacheHitRate: 0,
        },
        viewerEntry: null,
        members: [],
        modelRankings: [],
        harnessRankings: [],
        modelTimeSeries: emptyModelSeries,
        harnessTimeSeries: emptyHarnessSeries,
      }
    }

    const memberUserIds = members.map((member) => member.userId)
    const filters: TelemetryFilter = { ownerUserIds: memberUserIds }
    const userLimit = Math.min(1000, Math.max(members.length, 100))
    const modelPairLimit = Math.min(10_000, Math.max(members.length * 10, 500))
    const harnessPairLimit = Math.min(10_000, Math.max(members.length * 5, 200))

    const [
      userBreakdowns,
      userModelBreakdowns,
      userHarnessBreakdowns,
      modelBreakdowns,
      harnessBreakdowns,
      modelHarnessBreakdowns,
      modelTimeSeriesRows,
      harnessTimeSeriesRows,
    ] = await Promise.all([
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'ownerUserId',
        filters,
        limit: userLimit,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'ownerUserId',
        secondaryDimension: 'model',
        filters,
        limit: modelPairLimit,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'ownerUserId',
        secondaryDimension: 'harness',
        filters,
        limit: harnessPairLimit,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'model',
        filters,
        limit: DIMENSION_BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'harness',
        filters,
        limit: HARNESS_BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: window.timeRange,
        dimension: 'model',
        secondaryDimension: 'harness',
        filters,
        limit: MODEL_HARNESS_PAIR_LIMIT,
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange: window.timeRange,
        bucket: window.bucket,
        tzOffsetMinutes,
        filters,
        groupBy: ['model'],
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange: window.timeRange,
        bucket: window.bucket,
        tzOffsetMinutes,
        filters,
        groupBy: ['harness'],
      }),
    ])

    const {
      summary,
      entries: memberEntries,
      viewerEntry,
    } = buildOrganizationLeaderboardMembers({
      members,
      userBreakdowns,
      userModelBreakdowns,
      userHarnessBreakdowns,
      modelPricingService: this.modelPricingService,
      viewerUserId: userId,
      sortBy,
      limit,
    })

    const memberUserIdSet = new Set(members.map((m) => String(m.userId)))
    const { topHarnessByModel, topModelByHarness } = buildCompanionMaps(modelHarnessBreakdowns)

    const modelRankings = buildOrganizationLeaderboardDimensionRankings({
      dimension: 'model',
      dimensionBreakdowns: modelBreakdowns,
      userDimensionBreakdowns: userModelBreakdowns,
      modelHarnessBreakdowns,
      memberUserIds: memberUserIdSet,
      topCompanionByKey: topHarnessByModel,
      modelPricingService: this.modelPricingService,
      sortBy,
      limit,
    })

    const harnessRankings = buildOrganizationLeaderboardDimensionRankings({
      dimension: 'harness',
      dimensionBreakdowns: harnessBreakdowns,
      userDimensionBreakdowns: userHarnessBreakdowns,
      modelHarnessBreakdowns,
      memberUserIds: memberUserIdSet,
      topCompanionByKey: topModelByHarness,
      modelPricingService: this.modelPricingService,
      sortBy,
      limit,
    })

    const modelLabels = new Map(modelRankings.map((item) => [item.key, item.label]))
    const harnessLabels = new Map(harnessRankings.map((item) => [item.key, item.label]))

    const modelTimeSeries = buildOrganizationLeaderboardStackedSeries({
      range,
      window,
      dimension: 'model',
      points: modelTimeSeriesRows,
      modelPricingService: this.modelPricingService,
      sortBy,
      labelByKey: modelLabels,
    })

    const harnessTimeSeries = buildOrganizationLeaderboardStackedSeries({
      range,
      window,
      dimension: 'harness',
      points: harnessTimeSeriesRows,
      modelPricingService: this.modelPricingService,
      sortBy,
      labelByKey: harnessLabels,
    })

    return {
      organization: {
        id: organization.id,
        slug: organization.slug,
        name: organization.name,
        avatarUrl: organization.avatarUrl,
        role: organization.role,
        memberCount: members.length,
      },
      range,
      sortBy,
      generatedAt: window.generatedAt,
      tzOffsetMinutes,
      timeRange: window.timeRange,
      summary,
      viewerEntry,
      members: memberEntries,
      modelRankings,
      harnessRankings,
      modelTimeSeries,
      harnessTimeSeries,
    }
  }
}
