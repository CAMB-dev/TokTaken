import { inject } from '@adonisjs/core'
import type {
  PublicLeaderboardEntry,
  PublicLeaderboardQueryParams,
  PublicLeaderboardRange,
  PublicLeaderboardResponse,
  PublicLeaderboardSortBy,
  PublicLeaderboardSummary,
  TelemetryBreakdownItem,
  TelemetryFilter,
} from '@toktaken/shared'
import UserRepository from '#repositories/user_repository'
import { resolveOverviewTrendWindow } from '#services/overview_trend_windows'
import PublicProfileIdCodec from '#services/public_profile_id_codec'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

const DEFAULT_LEADERBOARD_LIMIT = 50
const MAX_LEADERBOARD_LIMIT = 100
/** Minimum input + cacheRead tokens required to be prioritized on the cacheHitRate board. */
export const CACHE_HIT_RATE_MIN_ELIGIBLE_TOKENS = 50_000
const RATE_PRECISION = 10_000

export interface PublicLeaderboardUserMeta {
  id: number
  personalSlug: string
  displayName: string
  initials: string
  avatarUrl: string | null
}

function normalizeTzOffsetMinutes(value?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(-840, Math.min(840, Math.trunc(value)))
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

function pickTopSecondaryByUser(rows: readonly TelemetryBreakdownItem[]): Map<string, string> {
  const bestByUser = new Map<string, { secondaryKey: string; totalTokens: number }>()
  for (const row of rows) {
    const userKey = row.key
    const secondaryKey = row.secondaryKey?.trim()
    if (!userKey || !secondaryKey || row.totalTokens <= 0) continue

    const existing = bestByUser.get(userKey)
    if (
      !existing ||
      row.totalTokens > existing.totalTokens ||
      (row.totalTokens === existing.totalTokens &&
        secondaryKey.localeCompare(existing.secondaryKey) < 0)
    ) {
      bestByUser.set(userKey, { secondaryKey, totalTokens: row.totalTokens })
    }
  }

  const result = new Map<string, string>()
  for (const [userKey, entry] of bestByUser.entries()) {
    result.set(userKey, entry.secondaryKey)
  }
  return result
}

interface ScoredCandidate {
  user: PublicLeaderboardUserMeta
  totalTokens: number
  inputTokens: number
  outputTokens: number
  reasoningTokens: number
  cacheReadTokens: number
  turnCount: number
  requestCount: number
  cacheHitRate: number
  reasoningShare: number
  topModel: string | null
  topHarness: string | null
  cacheEligible: boolean
}

function readSortScore(candidate: ScoredCandidate, sortBy: PublicLeaderboardSortBy): number {
  switch (sortBy) {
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
 * Pure aggregator building privacy-safe public leaderboard entries and community summary
 * strictly from opt-in public users and storage-agnostic breakdown rows.
 */
export function buildPublicLeaderboardData(options: {
  publicUsers: readonly PublicLeaderboardUserMeta[]
  userBreakdowns: readonly TelemetryBreakdownItem[]
  userModelBreakdowns: readonly TelemetryBreakdownItem[]
  userHarnessBreakdowns: readonly TelemetryBreakdownItem[]
  sortBy: PublicLeaderboardSortBy
  limit: number
}): {
  summary: PublicLeaderboardSummary
  entries: PublicLeaderboardEntry[]
} {
  const { publicUsers, userBreakdowns, userModelBreakdowns, userHarnessBreakdowns, sortBy, limit } =
    options

  const userByIdKey = new Map<string, PublicLeaderboardUserMeta>()
  for (const user of publicUsers) {
    userByIdKey.set(String(user.id), user)
  }

  const topModelByUser = pickTopSecondaryByUser(userModelBreakdowns)
  const topHarnessByUser = pickTopSecondaryByUser(userHarnessBreakdowns)

  const candidates: ScoredCandidate[] = []
  let sumTotalTokens = 0
  let sumTurnCount = 0
  let sumRequestCount = 0
  let sumReasoningTokens = 0
  let sumInputTokens = 0
  let sumCacheReadTokens = 0

  for (const row of userBreakdowns) {
    const user = userByIdKey.get(row.key)
    const totalTokens = Math.max(0, row.totalTokens)
    if (!user || totalTokens <= 0) continue

    const inputTokens = Math.max(0, row.inputTokens)
    const outputTokens = Math.max(0, row.outputTokens)
    const reasoningTokens = Math.min(outputTokens, Math.max(0, row.reasoningTokens))
    const cacheReadTokens = Math.max(0, row.cacheReadTokens)
    const turnCount = Math.max(0, row.turnCount)
    const requestCount = Math.max(0, row.requestCount)
    const cacheDenom = inputTokens + cacheReadTokens

    sumTotalTokens += totalTokens
    sumTurnCount += turnCount
    sumRequestCount += requestCount
    sumReasoningTokens += reasoningTokens
    sumInputTokens += inputTokens
    sumCacheReadTokens += cacheReadTokens

    candidates.push({
      user,
      totalTokens,
      inputTokens,
      outputTokens,
      reasoningTokens,
      cacheReadTokens,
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

    const scoreDiff = readSortScore(b, sortBy) - readSortScore(a, sortBy)
    if (scoreDiff !== 0) return scoreDiff

    if (b.totalTokens !== a.totalTokens) return b.totalTokens - a.totalTokens
    if (b.turnCount !== a.turnCount) return b.turnCount - a.turnCount
    return a.user.personalSlug.localeCompare(b.user.personalSlug)
  })

  let prevScoreKey: string | null = null
  let currentRank = 0

  const entries: PublicLeaderboardEntry[] = candidates.slice(0, limit).map((item, index) => {
    const scoreKey = `${hasEligibleForCache ? Number(item.cacheEligible) : 1}:${readSortScore(item, sortBy)}`
    if (prevScoreKey === null || scoreKey !== prevScoreKey) {
      currentRank = index + 1
      prevScoreKey = scoreKey
    }

    return {
      rank: currentRank,
      personalSlug: item.user.personalSlug,
      displayName: item.user.displayName,
      initials: item.user.initials,
      avatarUrl: item.user.avatarUrl,
      totalTokens: item.totalTokens,
      outputTokens: item.outputTokens,
      reasoningTokens: item.reasoningTokens,
      turnCount: item.turnCount,
      requestCount: item.requestCount,
      cacheHitRate: item.cacheHitRate,
      reasoningShare: item.reasoningShare,
      tokenShare: clampedRate(item.totalTokens, sumTotalTokens),
      topModel: item.topModel,
      topHarness: item.topHarness,
    }
  })

  return {
    summary: {
      publicProfileCount: publicUsers.length,
      activeDeveloperCount: candidates.length,
      totalTokens: sumTotalTokens,
      turnCount: sumTurnCount,
      requestCount: sumRequestCount,
      reasoningTokens: sumReasoningTokens,
      avgCacheHitRate: clampedRate(sumCacheReadTokens, sumInputTokens + sumCacheReadTokens),
    },
    entries,
  }
}

/**
 * Storage-agnostic service for the public developer leaderboard (`/leaderboard`).
 *
 * Strictly includes ONLY opt-in public users (`users.is_public = true`), resolving
 * control-plane metadata in application memory and querying `TelemetryStoreContract`
 * with explicit `ownerUserIds` so the analytical plane remains 100% Apache Doris ready.
 */
@inject()
export default class PublicLeaderboardService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly telemetryStore: TelemetryStoreContract,
    private readonly idCodec: PublicProfileIdCodec
  ) {}

  async getLeaderboard(
    params: PublicLeaderboardQueryParams = {}
  ): Promise<PublicLeaderboardResponse> {
    const range: PublicLeaderboardRange = params.range ?? 'last_7d'
    const sortBy: PublicLeaderboardSortBy = params.sortBy ?? 'tokens'
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const limit = Math.max(
      1,
      Math.min(MAX_LEADERBOARD_LIMIT, Math.trunc(params.limit ?? DEFAULT_LEADERBOARD_LIMIT))
    )

    const window = resolveOverviewTrendWindow(range, tzOffsetMinutes)
    const publicUserModels = await this.userRepository.listPublicProfiles()
    const publicUsers: PublicLeaderboardUserMeta[] = publicUserModels.map((u) => ({
      id: u.id,
      personalSlug: this.idCodec.encode(u.id),
      displayName: u.displayName,
      initials: u.initials,
      avatarUrl: u.avatarUrl,
    }))

    if (publicUsers.length === 0) {
      return {
        range,
        sortBy,
        generatedAt: window.generatedAt,
        tzOffsetMinutes,
        timeRange: window.timeRange,
        summary: {
          publicProfileCount: 0,
          activeDeveloperCount: 0,
          totalTokens: 0,
          turnCount: 0,
          requestCount: 0,
          reasoningTokens: 0,
          avgCacheHitRate: 0,
        },
        entries: [],
      }
    }

    const ownerUserIds = publicUsers.map((u) => u.id)
    const filters: TelemetryFilter = { ownerUserIds }
    const userLimit = Math.min(1000, Math.max(publicUsers.length, 100))
    const modelPairLimit = Math.min(10_000, Math.max(publicUsers.length * 10, 500))
    const harnessPairLimit = Math.min(10_000, Math.max(publicUsers.length * 5, 200))

    const [userBreakdowns, userModelBreakdowns, userHarnessBreakdowns] = await Promise.all([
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
    ])

    const { summary, entries } = buildPublicLeaderboardData({
      publicUsers,
      userBreakdowns,
      userModelBreakdowns,
      userHarnessBreakdowns,
      sortBy,
      limit,
    })

    return {
      range,
      sortBy,
      generatedAt: window.generatedAt,
      tzOffsetMinutes,
      timeRange: window.timeRange,
      summary,
      entries,
    }
  }
}
