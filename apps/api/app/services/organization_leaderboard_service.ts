import { inject } from '@adonisjs/core'
import type {
  OrganizationLeaderboardDimensionEntry,
  OrganizationLeaderboardMemberEntry,
  OrganizationLeaderboardQueryParams,
  OrganizationLeaderboardRange,
  OrganizationLeaderboardResponse,
  OrganizationLeaderboardSortBy,
  OrganizationLeaderboardSummary,
  OrganizationMemberSummary,
  TelemetryBreakdownItem,
  TelemetryFilter,
} from '@toktaken/shared'
import { OrganizationNotFoundException } from '#exceptions/organization_exception'
import OrganizationRepository from '#repositories/organization_repository'
import ModelPricingService, { type ModelUsageEntry } from '#services/model_pricing_service'
import { resolveOverviewTrendWindow } from '#services/overview_trend_windows'
import { CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS } from '#services/public_leaderboard_service'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

const DEFAULT_LEADERBOARD_LIMIT = 100
const MAX_LEADERBOARD_LIMIT = 200
const DIMENSION_BREAKDOWN_LIMIT = 200
const HARNESS_BREAKDOWN_LIMIT = 100
const MODEL_HARNESS_PAIR_LIMIT = 1_000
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
    }
  }
}
