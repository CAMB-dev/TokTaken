import { inject } from '@adonisjs/core'
import type {
  OrganizationAnalyticsDashboardResponse,
  OrganizationAnalyticsMemberItem,
  OrganizationAnalyticsQueryParams,
  OrganizationAnalyticsSummary,
  OrganizationOverviewDashboardResponse,
  OverviewComparisonDeltas,
  OverviewDailyTrendPoint,
  OverviewHeatmapQueryParams,
  OverviewHeatmapResponse,
  OverviewQueryParams,
  OverviewRankingsQueryParams,
  OverviewRankingsResponse,
  OverviewRealtimeMinutePoint,
  OverviewRealtimeRankings,
  OverviewRealtimeResponse,
  OverviewSevenDayTotals,
  OverviewSevenDayTrend,
  OverviewTrendPoint,
  OverviewTrendQueryParams,
  OverviewTrendRange,
  OverviewTrendResponse,
  OverviewYesterdaySameTimeMetrics,
  PersonalAnalyticsDashboardResponse,
  PersonalAnalyticsQueryParams,
  PersonalAnalyticsSummary,
  PersonalModelsToolsQueryParams,
  PersonalModelsToolsResponse,
  PersonalOverviewDashboardResponse,
  TelemetryAnalyticsDeviceOption,
  TelemetryBreakdownItem,
  TelemetryFilter,
  TelemetryRangePreset,
  TelemetryRecentTurnItem,
  TelemetrySummaryMetrics,
  TelemetryTimeRange,
  TelemetryTimeSeriesPoint,
  TimeBucketInterval,
} from '@toktaken/shared'
import { OrganizationNotFoundException } from '#exceptions/organization_exception'
import type Device from '#models/device'
import DeviceRepository from '#repositories/device_repository'
import OrganizationRepository from '#repositories/organization_repository'
import {
  buildActivityHeatmap,
  resolveActivityHeatmapWindow,
} from '#services/activity_heatmap_aggregator'
import ModelPricingService, { type ModelUsageEntry } from '#services/model_pricing_service'
import {
  buildDimensionRankingItems,
  buildModelRankingItems,
  computeOrganizationViewerRanking,
} from '#services/overview_rankings_aggregator'
import {
  formatLocalTrendBucketLabel,
  resolveOverviewTrendWindow,
} from '#services/overview_trend_windows'
import { buildPersonalModelsToolsAnalytics } from '#services/personal_models_tools_aggregator'
import {
  aggregateRealtimeRankings,
  formatProjectRankingLabel,
  normalizeProjectRankingKey,
} from '#services/realtime_ranking_aggregator'
import { TelemetryStoreContract } from '#telemetry/contracts/telemetry_store_contract'

const BUCKET_SECONDS: Readonly<Record<TimeBucketInterval, number>> = {
  '1m': 60,
  '5m': 300,
  '15m': 900,
  '1h': 3600,
  '6h': 21600,
  '1d': 86400,
}

const RANGE_MS: Readonly<Record<TelemetryRangePreset, number>> = {
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
}

const DEFAULT_BUCKET_BY_RANGE: Readonly<Record<TelemetryRangePreset, TimeBucketInterval>> = {
  '24h': '1h',
  '7d': '6h',
  '30d': '1d',
}

const BREAKDOWN_LIMIT = 12
const COST_MODEL_BREAKDOWN_LIMIT = 100
const RANKING_PRIMARY_LIMIT = 50
const RANKING_MODEL_PAIR_LIMIT = 1000
const RECENT_TURNS_LIMIT = 20
const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * 60 * 1000
const OVERVIEW_TREND_DAYS = 7
const REALTIME_WINDOW_MINUTES = 30
/** Per-turn cap (30 min) applied to organization overview runtime totals to resist idle/sleep outliers. */
const MAX_OVERVIEW_TURN_DURATION_MS = 30 * 60 * 1000

/**
 * Storage-agnostic analytical service for Personal and Organization Token Analytics.
 *
 * Strictly depends only on `TelemetryStoreContract`, `DeviceRepository`, and
 * `OrganizationRepository` (never SQL or concrete telemetry drivers), resolving
 * control-plane metadata and membership in application memory so the analytical
 * store can migrate cleanly to Apache Doris with zero cross-plane SQL JOINs.
 */
@inject()
export default class TelemetryAnalyticsService {
  constructor(
    private readonly telemetryStore: TelemetryStoreContract,
    private readonly deviceRepository: DeviceRepository,
    private readonly organizationRepository: OrganizationRepository,
    private readonly modelPricingService: ModelPricingService
  ) {}

  async getPersonalOverview(
    userId: number,
    params: OverviewQueryParams = {}
  ): Promise<PersonalOverviewDashboardResponse> {
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const {
      generatedAt,
      todayRange,
      yesterdayRange,
      sevenDayStartMs,
      sevenDayRange,
      prevSevenDayRange,
    } = resolveOverviewWindows(tzOffsetMinutes)
    const filters: TelemetryFilter = { ownerUserIds: [userId] }

    const [todaySummary, todayModels, yesterdaySummary, yesterdayModels, last7d, userDevices] =
      await Promise.all([
        this.telemetryStore.querySummary({ timeRange: todayRange, filters }),
        this.telemetryStore.queryBreakdown({
          timeRange: todayRange,
          dimension: 'model',
          filters,
          limit: COST_MODEL_BREAKDOWN_LIMIT,
        }),
        this.telemetryStore.querySummary({ timeRange: yesterdayRange, filters }),
        this.telemetryStore.queryBreakdown({
          timeRange: yesterdayRange,
          dimension: 'model',
          filters,
          limit: COST_MODEL_BREAKDOWN_LIMIT,
        }),
        this.buildSevenDayTrend(
          filters,
          tzOffsetMinutes,
          sevenDayStartMs,
          sevenDayRange,
          prevSevenDayRange
        ),
        this.deviceRepository.listPersonalByOwner(userId),
      ])

    const { todayBase, yesterdaySameTime, comparison } = this.buildOverviewComparison(
      todaySummary,
      todayModels,
      yesterdaySummary,
      yesterdayModels
    )

    return {
      generatedAt,
      tzOffsetMinutes,
      todayRange,
      yesterdayRange,
      today: {
        ...todayBase,
        activeDeviceCount: todaySummary.activeDeviceCount ?? 0,
      },
      yesterdaySameTime,
      comparison,
      registeredDeviceCount: userDevices.length,
      last7d,
    }
  }

  async getOrganizationOverview(
    userId: number,
    organizationId: number,
    params: OverviewQueryParams = {}
  ): Promise<OrganizationOverviewDashboardResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const {
      generatedAt,
      todayRange,
      yesterdayRange,
      sevenDayStartMs,
      sevenDayRange,
      prevSevenDayRange,
    } = resolveOverviewWindows(tzOffsetMinutes)
    const filters: TelemetryFilter = { ownerUserIds: memberUserIds }
    const memberRankingLimit = Math.max(members.length, RANKING_PRIMARY_LIMIT)
    const memberModelPairLimit = Math.max(members.length * 20, RANKING_MODEL_PAIR_LIMIT)

    const [
      todaySummary,
      todayModels,
      todayMemberBreakdowns,
      todayMemberModelBreakdowns,
      yesterdaySummary,
      yesterdayModels,
      last7d,
    ] = await Promise.all([
      this.telemetryStore.querySummary({
        timeRange: todayRange,
        filters,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: todayRange,
        dimension: 'model',
        filters,
        limit: COST_MODEL_BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: todayRange,
        dimension: 'ownerUserId',
        filters,
        limit: memberRankingLimit,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: todayRange,
        dimension: 'ownerUserId',
        secondaryDimension: 'model',
        filters,
        limit: memberModelPairLimit,
      }),
      this.telemetryStore.querySummary({
        timeRange: yesterdayRange,
        filters,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: yesterdayRange,
        dimension: 'model',
        filters,
        limit: COST_MODEL_BREAKDOWN_LIMIT,
      }),
      this.buildSevenDayTrend(
        filters,
        tzOffsetMinutes,
        sevenDayStartMs,
        sevenDayRange,
        prevSevenDayRange
      ),
    ])

    const { todayBase, yesterdaySameTime, comparison } = this.buildOverviewComparison(
      todaySummary,
      todayModels,
      yesterdaySummary,
      yesterdayModels
    )

    const activeMemberCount = todaySummary.activeUserCount ?? 0
    const totalTurnDurationMs = todaySummary.totalTurnDurationMs ?? 0
    const activeTurnDurationMemberCount =
      todaySummary.activeTurnDurationUserCount ?? activeMemberCount
    const perCapitaAgentDurationMs =
      activeTurnDurationMemberCount > 0
        ? Math.round(totalTurnDurationMs / activeTurnDurationMemberCount)
        : null

    const yesterdayActiveMemberCount = yesterdaySummary.activeUserCount ?? 0
    const yesterdayTotalTurnDurationMs = yesterdaySummary.totalTurnDurationMs ?? 0
    const yesterdayTurnDurationMemberCount =
      yesterdaySummary.activeTurnDurationUserCount ?? yesterdayActiveMemberCount
    const yesterdayPerCapitaAgentDurationMs =
      yesterdayTurnDurationMemberCount > 0
        ? Math.round(yesterdayTotalTurnDurationMs / yesterdayTurnDurationMemberCount)
        : null

    const perCapitaAgentDurationDeltaRate =
      perCapitaAgentDurationMs !== null && yesterdayPerCapitaAgentDurationMs !== null
        ? computeDeltaRate(perCapitaAgentDurationMs, yesterdayPerCapitaAgentDurationMs)
        : null

    const viewerRanking = computeOrganizationViewerRanking({
      viewerUserId: userId,
      memberBreakdowns: todayMemberBreakdowns,
      memberModelBreakdowns: todayMemberModelBreakdowns,
      modelPricingService: this.modelPricingService,
      activeMemberCount,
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
      generatedAt,
      tzOffsetMinutes,
      todayRange,
      yesterdayRange,
      today: {
        ...todayBase,
        activeMemberCount,
        totalTurnDurationMs,
        activeTurnDurationMemberCount,
        perCapitaAgentDurationMs,
      },
      yesterdaySameTime: {
        ...yesterdaySameTime,
        perCapitaAgentDurationMs: yesterdayPerCapitaAgentDurationMs,
      },
      comparison: {
        ...comparison,
        perCapitaAgentDurationDeltaRate,
      },
      viewerRanking,
      last7d,
    }
  }

  async getPersonalRealtime(userId: number): Promise<OverviewRealtimeResponse> {
    return this.buildRealtimeResponse({ ownerUserIds: [userId] }, { mode: 'personal', userId })
  }

  async getOrganizationRealtime(
    userId: number,
    organizationId: number
  ): Promise<OverviewRealtimeResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)

    return this.buildRealtimeResponse(
      { ownerUserIds: memberUserIds },
      { mode: 'organization', members }
    )
  }

  async getPersonalTrend(
    userId: number,
    params: OverviewTrendQueryParams = {}
  ): Promise<OverviewTrendResponse> {
    return this.buildOverviewTrendResponse({ ownerUserIds: [userId] }, params)
  }

  async getOrganizationTrend(
    userId: number,
    organizationId: number,
    params: OverviewTrendQueryParams = {}
  ): Promise<OverviewTrendResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)

    return this.buildOverviewTrendResponse({ ownerUserIds: memberUserIds }, params)
  }

  async getPersonalRankings(
    userId: number,
    params: OverviewRankingsQueryParams = {}
  ): Promise<OverviewRankingsResponse> {
    return this.buildOverviewRankingsResponse(
      { ownerUserIds: [userId] },
      { mode: 'personal', userId },
      params
    )
  }

  async getOrganizationRankings(
    userId: number,
    organizationId: number,
    params: OverviewRankingsQueryParams = {}
  ): Promise<OverviewRankingsResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)

    return this.buildOverviewRankingsResponse(
      { ownerUserIds: memberUserIds },
      { mode: 'organization', members },
      params
    )
  }

  async getPersonalHeatmap(
    userId: number,
    params: OverviewHeatmapQueryParams = {}
  ): Promise<OverviewHeatmapResponse> {
    return this.buildOverviewHeatmapResponse({ ownerUserIds: [userId] }, params)
  }

  async getOrganizationHeatmap(
    userId: number,
    organizationId: number,
    params: OverviewHeatmapQueryParams = {}
  ): Promise<OverviewHeatmapResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)

    return this.buildOverviewHeatmapResponse({ ownerUserIds: memberUserIds }, params)
  }

  async getPersonalModelsTools(
    userId: number,
    params: PersonalModelsToolsQueryParams = {}
  ): Promise<PersonalModelsToolsResponse> {
    const range: OverviewTrendRange = params.range ?? 'last_7d'
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const win = resolveOverviewTrendWindow(range, tzOffsetMinutes)
    const baseScopeFilter: TelemetryFilter = { ownerUserIds: [userId] }
    const activeFilter: TelemetryFilter = {
      ...baseScopeFilter,
      ...(params.harness ? { harnesses: [params.harness] } : {}),
      ...(params.model ? { models: [params.model] } : {}),
    }

    const [
      summary,
      modelBreakdowns,
      harnessBreakdowns,
      reasoningEffortBreakdowns,
      harnessModelBreakdowns,
      effortModelBreakdowns,
      harnessEffortBreakdowns,
      filterValues,
    ] = await Promise.all([
      this.telemetryStore.querySummary({
        timeRange: win.timeRange,
        filters: activeFilter,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'model',
        filters: activeFilter,
        limit: COST_MODEL_BREAKDOWN_LIMIT,
        includeTurnDuration: true,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'harness',
        filters: activeFilter,
        limit: RANKING_PRIMARY_LIMIT,
        includeTurnDuration: true,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'reasoningEffort',
        filters: activeFilter,
        limit: 20,
        includeTurnDuration: true,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'harness',
        secondaryDimension: 'model',
        filters: activeFilter,
        limit: RANKING_MODEL_PAIR_LIMIT,
        includeTurnDuration: true,
        maxTurnDurationMs: MAX_OVERVIEW_TURN_DURATION_MS,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'reasoningEffort',
        secondaryDimension: 'model',
        filters: activeFilter,
        limit: RANKING_MODEL_PAIR_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'harness',
        secondaryDimension: 'reasoningEffort',
        filters: activeFilter,
        limit: 500,
      }),
      this.telemetryStore.queryFilterValues({
        timeRange: win.timeRange,
        filters: baseScopeFilter,
      }),
    ])

    const aggregated = buildPersonalModelsToolsAnalytics({
      summary,
      modelBreakdowns,
      harnessBreakdowns,
      reasoningEffortBreakdowns,
      harnessModelBreakdowns,
      effortModelBreakdowns,
      harnessEffortBreakdowns,
      modelPricingService: this.modelPricingService,
    })

    return {
      range,
      generatedAt: win.generatedAt,
      tzOffsetMinutes,
      timeRange: win.timeRange,
      filters: {
        harness: params.harness ?? null,
        model: params.model ?? null,
      },
      filterOptions: {
        harnesses: filterValues.harnesses,
        models: filterValues.models,
      },
      ...aggregated,
    }
  }

  async getPersonalDashboard(
    userId: number,
    params: PersonalAnalyticsQueryParams = {}
  ): Promise<PersonalAnalyticsDashboardResponse> {
    const { range, bucket, bucketMs, fromMs, toMs, timeRange } = resolveTimeWindow(
      params.range,
      params.bucket
    )

    const baseScopeFilter: TelemetryFilter = {
      ownerUserIds: [userId],
    }

    const activeFilter: TelemetryFilter = {
      ...baseScopeFilter,
      ...(params.deviceId ? { deviceIds: [params.deviceId] } : {}),
      ...(params.harness ? { harnesses: [params.harness] } : {}),
      ...(params.model ? { models: [params.model] } : {}),
      ...(params.requestType ? { requestTypes: [params.requestType] } : {}),
    }

    const [
      rawSummary,
      rawTimeSeries,
      modelBreakdown,
      requestTypeBreakdown,
      harnessBreakdown,
      deviceBreakdown,
      reasoningEffortBreakdown,
      rawRecentTurns,
      filterValues,
      userDevices,
    ] = await Promise.all([
      this.telemetryStore.querySummary({ timeRange, filters: activeFilter }),
      this.telemetryStore.queryTimeSeries({ timeRange, bucket, filters: activeFilter }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'model',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'requestType',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'harness',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'deviceId',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'reasoningEffort',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryRecentTurns({
        timeRange,
        filters: activeFilter,
        limit: RECENT_TURNS_LIMIT,
      }),
      this.telemetryStore.queryFilterValues({ timeRange, filters: baseScopeFilter }),
      this.deviceRepository.listPersonalByOwner(userId),
    ])

    const deviceMap = new Map<string, Device>(userDevices.map((device) => [device.id, device]))

    const summary: PersonalAnalyticsSummary = {
      ...rawSummary,
      avgTurnDurationMs: rawSummary.avgTurnDurationMs ?? null,
      cacheHitRate: computeClampedRate(
        rawSummary.cacheReadTokens,
        rawSummary.inputTokens + rawSummary.cacheReadTokens
      ),
      reasoningShare: computeClampedRate(rawSummary.reasoningTokens, rawSummary.outputTokens),
      errorRate: computeClampedRate(rawSummary.errorCount, rawSummary.requestCount),
    }

    const timeSeries = zeroFillTimeSeries(rawTimeSeries, fromMs, toMs, bucketMs)

    const enrichedDevicesBreakdown: TelemetryBreakdownItem[] = deviceBreakdown.map((item) => ({
      ...item,
      label: deviceMap.get(item.key)?.name ?? formatFallbackDeviceName(item.key),
    }))

    const enrichedRecentTurns: TelemetryRecentTurnItem[] = rawRecentTurns.map((turn) => {
      const device = deviceMap.get(turn.deviceId)
      return {
        ...turn,
        deviceName: device?.name ?? formatFallbackDeviceName(turn.deviceId),
        deviceKind: device?.kind ?? 'other',
      }
    })

    const deviceOptions: TelemetryAnalyticsDeviceOption[] = filterValues.deviceIds
      .map((deviceId) => {
        const device = deviceMap.get(deviceId)
        return {
          id: deviceId,
          name: device?.name ?? formatFallbackDeviceName(deviceId),
          kind: device?.kind ?? 'other',
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))

    return {
      range,
      bucket,
      timeRange,
      summary,
      timeSeries,
      breakdowns: {
        models: modelBreakdown,
        requestTypes: requestTypeBreakdown,
        harnesses: harnessBreakdown,
        devices: enrichedDevicesBreakdown,
        reasoningEfforts: reasoningEffortBreakdown,
      },
      recentTurns: enrichedRecentTurns,
      filterOptions: {
        devices: deviceOptions,
        harnesses: filterValues.harnesses,
        models: filterValues.models,
        requestTypes: filterValues.requestTypes,
        reasoningEfforts: filterValues.reasoningEfforts,
      },
    }
  }

  /**
   * Aggregated WakaTime-style Organization View analytics across all current members
   * of an organization. Intentionally returns ONLY aggregated team metrics and member
   * totals — never private device names/keys or raw turn/session records.
   */
  async getOrganizationDashboard(
    userId: number,
    organizationId: number,
    params: OrganizationAnalyticsQueryParams = {}
  ): Promise<OrganizationAnalyticsDashboardResponse> {
    const organization = await this.organizationRepository.getListItemForUser(
      organizationId,
      userId
    )
    if (!organization) {
      throw new OrganizationNotFoundException(organizationId)
    }

    const members = await this.organizationRepository.listMembers(organizationId)
    const memberUserIds = members.map((member) => member.userId)

    const { range, bucket, bucketMs, fromMs, toMs, timeRange } = resolveTimeWindow(
      params.range,
      params.bucket
    )

    const baseScopeFilter: TelemetryFilter = {
      ownerUserIds: memberUserIds,
    }

    const activeFilter: TelemetryFilter = {
      ...baseScopeFilter,
      ...(params.harness ? { harnesses: [params.harness] } : {}),
      ...(params.model ? { models: [params.model] } : {}),
      ...(params.requestType ? { requestTypes: [params.requestType] } : {}),
    }

    const memberBreakdownLimit = Math.max(1, Math.min(100, Math.max(members.length, 50)))

    const [
      rawSummary,
      rawTimeSeries,
      modelBreakdown,
      requestTypeBreakdown,
      harnessBreakdown,
      reasoningEffortBreakdown,
      rawMemberBreakdown,
      filterValues,
    ] = await Promise.all([
      this.telemetryStore.querySummary({ timeRange, filters: activeFilter }),
      this.telemetryStore.queryTimeSeries({ timeRange, bucket, filters: activeFilter }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'model',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'requestType',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'harness',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'reasoningEffort',
        filters: activeFilter,
        limit: BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange,
        dimension: 'ownerUserId',
        filters: activeFilter,
        limit: memberBreakdownLimit,
      }),
      this.telemetryStore.queryFilterValues({ timeRange, filters: baseScopeFilter }),
    ])

    const statsByUserId = new Map<number, TelemetryBreakdownItem>()
    for (const item of rawMemberBreakdown) {
      const parsedUserId = Number(item.key)
      if (Number.isInteger(parsedUserId) && parsedUserId > 0) {
        statsByUserId.set(parsedUserId, item)
      }
    }

    const memberItems: OrganizationAnalyticsMemberItem[] = members
      .map((member) => {
        const stats = statsByUserId.get(member.userId)
        const inputTokens = stats?.inputTokens ?? 0
        const outputTokens = stats?.outputTokens ?? 0
        const cacheReadTokens = stats?.cacheReadTokens ?? 0
        const cacheWriteTokens = stats?.cacheWriteTokens ?? 0
        const reasoningTokens = stats?.reasoningTokens ?? 0
        const totalTokens = stats?.totalTokens ?? 0

        return {
          userId: member.userId,
          displayName: member.displayName,
          avatarUrl: member.avatarUrl,
          initials: member.initials,
          role: member.role,
          requestCount: stats?.requestCount ?? 0,
          turnCount: stats?.turnCount ?? 0,
          errorCount: stats?.errorCount ?? 0,
          inputTokens,
          outputTokens,
          cacheReadTokens,
          cacheWriteTokens,
          reasoningTokens,
          totalTokens,
          cacheHitRate: computeClampedRate(cacheReadTokens, inputTokens + cacheReadTokens),
          avgLatencyMs: stats?.avgLatencyMs ?? null,
        }
      })
      .sort((a, b) => {
        if (b.totalTokens !== a.totalTokens) {
          return b.totalTokens - a.totalTokens
        }
        return a.displayName.localeCompare(b.displayName)
      })

    const activeMemberCount = memberItems.filter((member) => member.totalTokens > 0).length

    const summary: OrganizationAnalyticsSummary = {
      ...rawSummary,
      avgTurnDurationMs: rawSummary.avgTurnDurationMs ?? null,
      cacheHitRate: computeClampedRate(
        rawSummary.cacheReadTokens,
        rawSummary.inputTokens + rawSummary.cacheReadTokens
      ),
      reasoningShare: computeClampedRate(rawSummary.reasoningTokens, rawSummary.outputTokens),
      errorRate: computeClampedRate(rawSummary.errorCount, rawSummary.requestCount),
      memberCount: members.length,
      activeMemberCount,
    }

    const timeSeries = zeroFillTimeSeries(rawTimeSeries, fromMs, toMs, bucketMs)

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
      bucket,
      timeRange,
      summary,
      timeSeries,
      breakdowns: {
        models: modelBreakdown,
        requestTypes: requestTypeBreakdown,
        harnesses: harnessBreakdown,
        reasoningEfforts: reasoningEffortBreakdown,
      },
      members: memberItems,
      filterOptions: {
        harnesses: filterValues.harnesses,
        models: filterValues.models,
        requestTypes: filterValues.requestTypes,
        reasoningEfforts: filterValues.reasoningEfforts,
      },
    }
  }

  private buildOverviewComparison(
    todaySummary: TelemetrySummaryMetrics,
    todayModels: TelemetryBreakdownItem[],
    yesterdaySummary: TelemetrySummaryMetrics,
    yesterdayModels: TelemetryBreakdownItem[]
  ): {
    todayBase: {
      inputTokens: number
      normalOutputTokens: number
      reasoningTokens: number
      cacheReadTokens: number
      cacheWriteTokens: number
      totalTokens: number
      outputTokens: number
      estimatedCostUsd: number
      cacheSavingsUsd: number
      turnCount: number
      requestCount: number
      errorCount: number
      avgTurnDurationMs: number | null
      activeProjectCount: number
    }
    yesterdaySameTime: OverviewYesterdaySameTimeMetrics
    comparison: OverviewComparisonDeltas
  } {
    const todayCost = this.modelPricingService.estimateBreakdownCost(todayModels)
    const yesterdayCost = this.modelPricingService.estimateBreakdownCost(yesterdayModels)

    const reasoningTokens = Math.min(todaySummary.outputTokens, todaySummary.reasoningTokens)
    const normalOutputTokens = Math.max(0, todaySummary.outputTokens - reasoningTokens)

    const todayBase = {
      inputTokens: todaySummary.inputTokens,
      normalOutputTokens,
      reasoningTokens,
      cacheReadTokens: todaySummary.cacheReadTokens,
      cacheWriteTokens: todaySummary.cacheWriteTokens,
      totalTokens: todaySummary.totalTokens,
      outputTokens: todaySummary.outputTokens,
      estimatedCostUsd: todayCost.estimatedCostUsd,
      cacheSavingsUsd: todayCost.cacheSavingsUsd,
      turnCount: todaySummary.turnCount,
      requestCount: todaySummary.requestCount,
      errorCount: todaySummary.errorCount,
      avgTurnDurationMs: todaySummary.avgTurnDurationMs ?? null,
      activeProjectCount: todaySummary.activeProjectCount ?? 0,
    }

    const yesterdaySameTime: OverviewYesterdaySameTimeMetrics = {
      totalTokens: yesterdaySummary.totalTokens,
      estimatedCostUsd: yesterdayCost.estimatedCostUsd,
      turnCount: yesterdaySummary.turnCount,
      requestCount: yesterdaySummary.requestCount,
      avgTurnDurationMs: yesterdaySummary.avgTurnDurationMs ?? null,
    }

    const comparison: OverviewComparisonDeltas = {
      totalTokensDeltaRate: computeDeltaRate(todayBase.totalTokens, yesterdaySameTime.totalTokens),
      estimatedCostDeltaRate: computeDeltaRate(
        todayBase.estimatedCostUsd,
        yesterdaySameTime.estimatedCostUsd
      ),
      turnCountDeltaRate: computeDeltaRate(todayBase.turnCount, yesterdaySameTime.turnCount),
      requestCountDeltaRate: computeDeltaRate(
        todayBase.requestCount,
        yesterdaySameTime.requestCount
      ),
    }

    return { todayBase, yesterdaySameTime, comparison }
  }

  private async buildSevenDayTrend(
    filters: TelemetryFilter,
    tzOffsetMinutes: number,
    sevenDayStartMs: number,
    sevenDayRange: TelemetryTimeRange,
    prevSevenDayRange: TelemetryTimeRange
  ): Promise<OverviewSevenDayTrend> {
    const [dailySeries, dailyByModelSeries, prevSevenDaySummary, prevSevenDayModels] =
      await Promise.all([
        this.telemetryStore.queryTimeSeries({
          timeRange: sevenDayRange,
          bucket: '1d',
          tzOffsetMinutes,
          filters,
        }),
        this.telemetryStore.queryTimeSeries({
          timeRange: sevenDayRange,
          bucket: '1d',
          tzOffsetMinutes,
          filters,
          groupBy: ['model'],
        }),
        this.telemetryStore.querySummary({ timeRange: prevSevenDayRange, filters }),
        this.telemetryStore.queryBreakdown({
          timeRange: prevSevenDayRange,
          dimension: 'model',
          filters,
          limit: COST_MODEL_BREAKDOWN_LIMIT,
        }),
      ])

    const dailyByBucketMs = indexSeriesByBucketMs(dailySeries)
    const modelEntriesByBucketMs = groupModelUsageEntriesByBucketMs(dailyByModelSeries)
    const allModelEntries: ModelUsageEntry[] = []

    const days: OverviewDailyTrendPoint[] = []
    let totalTokens = 0
    let totalTurnCount = 0
    let totalRequestCount = 0

    for (let dayIndex = 0; dayIndex < OVERVIEW_TREND_DAYS; dayIndex++) {
      const bucketStartMs = sevenDayStartMs + dayIndex * DAY_MS
      const point = dailyByBucketMs.get(bucketStartMs)
      const dayModelEntries = modelEntriesByBucketMs.get(bucketStartMs) ?? []
      allModelEntries.push(...dayModelEntries)

      const outputTokens = point?.outputTokens ?? 0
      const reasoningTokens = Math.min(outputTokens, point?.reasoningTokens ?? 0)
      const normalOutputTokens = Math.max(0, outputTokens - reasoningTokens)
      const dayTotalTokens = point?.totalTokens ?? 0
      const dayTurnCount = point?.turnCount ?? 0
      const dayRequestCount = point?.requestCount ?? 0
      const dayCost =
        dayModelEntries.length > 0
          ? this.modelPricingService.estimateUsagesCost(dayModelEntries).estimatedCostUsd
          : 0

      totalTokens += dayTotalTokens
      totalTurnCount += dayTurnCount
      totalRequestCount += dayRequestCount

      days.push({
        bucketStart: new Date(bucketStartMs).toISOString(),
        date: formatLocalDateLabel(bucketStartMs, tzOffsetMinutes),
        totalTokens: dayTotalTokens,
        inputTokens: point?.inputTokens ?? 0,
        normalOutputTokens,
        reasoningTokens,
        cacheReadTokens: point?.cacheReadTokens ?? 0,
        cacheWriteTokens: point?.cacheWriteTokens ?? 0,
        estimatedCostUsd: dayCost,
        turnCount: dayTurnCount,
        requestCount: dayRequestCount,
      })
    }

    const totals: OverviewSevenDayTotals = {
      totalTokens,
      estimatedCostUsd:
        this.modelPricingService.estimateUsagesCost(allModelEntries).estimatedCostUsd,
      turnCount: totalTurnCount,
      requestCount: totalRequestCount,
    }

    const prevCost = this.modelPricingService.estimateBreakdownCost(prevSevenDayModels)
    const previousTotals: OverviewSevenDayTotals = {
      totalTokens: prevSevenDaySummary.totalTokens,
      estimatedCostUsd: prevCost.estimatedCostUsd,
      turnCount: prevSevenDaySummary.turnCount,
      requestCount: prevSevenDaySummary.requestCount,
    }

    const comparison: OverviewComparisonDeltas = {
      totalTokensDeltaRate: computeDeltaRate(totals.totalTokens, previousTotals.totalTokens),
      estimatedCostDeltaRate: computeDeltaRate(
        totals.estimatedCostUsd,
        previousTotals.estimatedCostUsd
      ),
      turnCountDeltaRate: computeDeltaRate(totals.turnCount, previousTotals.turnCount),
      requestCountDeltaRate: computeDeltaRate(totals.requestCount, previousTotals.requestCount),
    }

    return {
      days,
      totals,
      previousTotals,
      comparison,
    }
  }

  private async buildRealtimeResponse(
    filters: TelemetryFilter,
    rankingScope:
      | { mode: 'personal'; userId: number }
      | { mode: 'organization'; members: Array<{ userId: number; displayName: string }> },
    nowMs = Date.now()
  ): Promise<OverviewRealtimeResponse> {
    const currentMinuteStartMs = Math.floor(nowMs / MINUTE_MS) * MINUTE_MS
    const fromMs = currentMinuteStartMs - (REALTIME_WINDOW_MINUTES - 1) * MINUTE_MS
    const toMs = currentMinuteStartMs + MINUTE_MS
    const timeRange: TelemetryTimeRange = {
      from: new Date(fromMs).toISOString(),
      to: new Date(toMs).toISOString(),
    }

    const primaryDimension = rankingScope.mode === 'personal' ? 'deviceId' : 'ownerUserId'

    const [
      minuteSeries,
      minuteByModelSeries,
      windowSummary,
      primaryRankingSeries,
      projectRankingSeries,
      personalDevices,
    ] = await Promise.all([
      this.telemetryStore.queryTimeSeries({
        timeRange,
        bucket: '1m',
        filters,
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange,
        bucket: '1m',
        filters,
        groupBy: ['model'],
      }),
      this.telemetryStore.querySummary({ timeRange, filters }),
      this.telemetryStore.queryTimeSeries({
        timeRange,
        bucket: '1m',
        filters,
        groupBy: [primaryDimension, 'model'],
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange,
        bucket: '1m',
        filters,
        groupBy: ['projectKey', 'model'],
      }),
      rankingScope.mode === 'personal'
        ? this.deviceRepository.listPersonalByOwner(rankingScope.userId)
        : Promise.resolve<Device[]>([]),
    ])

    const minuteByBucketMs = indexSeriesByBucketMs(minuteSeries)
    const modelEntriesByBucketMs = groupModelUsageEntriesByBucketMs(minuteByModelSeries)
    const allModelEntries: ModelUsageEntry[] = []

    const points: OverviewRealtimeMinutePoint[] = []
    let totalTokens = 0
    let totalRequestCount = 0

    for (let minuteIndex = 0; minuteIndex < REALTIME_WINDOW_MINUTES; minuteIndex++) {
      const bucketStartMs = fromMs + minuteIndex * MINUTE_MS
      const point = minuteByBucketMs.get(bucketStartMs)
      const minuteModelEntries = modelEntriesByBucketMs.get(bucketStartMs) ?? []
      allModelEntries.push(...minuteModelEntries)

      const bucketTotalTokens = point?.totalTokens ?? 0
      const bucketRequestCount = point?.requestCount ?? 0
      const bucketCost =
        minuteModelEntries.length > 0
          ? this.modelPricingService.estimateUsagesCost(minuteModelEntries).estimatedCostUsd
          : 0

      totalTokens += bucketTotalTokens
      totalRequestCount += bucketRequestCount

      points.push({
        bucketStart: new Date(bucketStartMs).toISOString(),
        totalTokens: bucketTotalTokens,
        estimatedCostUsd: bucketCost,
        turnCount: point?.turnCount ?? 0,
        requestCount: bucketRequestCount,
      })
    }

    const projects = aggregateRealtimeRankings({
      points: projectRankingSeries,
      dimension: 'projectKey',
      modelPricingService: this.modelPricingService,
      normalizeKey: normalizeProjectRankingKey,
      resolveLabel: formatProjectRankingLabel,
    })

    let rankings: OverviewRealtimeRankings
    if (rankingScope.mode === 'personal') {
      const deviceNameById = new Map<string, string>(
        personalDevices.map((device) => [device.id, device.name])
      )
      rankings = {
        devices: aggregateRealtimeRankings({
          points: primaryRankingSeries,
          dimension: 'deviceId',
          modelPricingService: this.modelPricingService,
          resolveLabel: (id) => deviceNameById.get(id) ?? formatFallbackDeviceName(id),
        }),
        projects,
      }
    } else {
      const memberNameById = new Map<string, string>(
        rankingScope.members.map((member) => [String(member.userId), member.displayName])
      )
      rankings = {
        members: aggregateRealtimeRankings({
          points: primaryRankingSeries,
          dimension: 'ownerUserId',
          modelPricingService: this.modelPricingService,
          resolveLabel: (id) => memberNameById.get(id) ?? `成员 #${id}`,
        }),
        projects,
      }
    }

    return {
      generatedAt: new Date(nowMs).toISOString(),
      windowMinutes: REALTIME_WINDOW_MINUTES,
      points,
      totals: {
        totalTokens,
        estimatedCostUsd:
          this.modelPricingService.estimateUsagesCost(allModelEntries).estimatedCostUsd,
        turnCount: windowSummary.turnCount,
        requestCount: totalRequestCount,
      },
      rankings,
    }
  }

  private async buildOverviewTrendResponse(
    filters: TelemetryFilter,
    params: OverviewTrendQueryParams
  ): Promise<OverviewTrendResponse> {
    const range: OverviewTrendRange = params.range ?? 'last_7d'
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const win = resolveOverviewTrendWindow(range, tzOffsetMinutes)

    const [
      currentSeries,
      currentByModelSeries,
      currentSummary,
      previousSeries,
      previousByModelSeries,
      previousSummary,
    ] = await Promise.all([
      this.telemetryStore.queryTimeSeries({
        timeRange: win.timeRange,
        bucket: win.bucket,
        tzOffsetMinutes,
        filters,
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange: win.timeRange,
        bucket: win.bucket,
        tzOffsetMinutes,
        filters,
        groupBy: ['model'],
      }),
      this.telemetryStore.querySummary({ timeRange: win.timeRange, filters }),
      this.telemetryStore.queryTimeSeries({
        timeRange: win.previousTimeRange,
        bucket: win.bucket,
        tzOffsetMinutes,
        filters,
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange: win.previousTimeRange,
        bucket: win.bucket,
        tzOffsetMinutes,
        filters,
        groupBy: ['model'],
      }),
      this.telemetryStore.querySummary({ timeRange: win.previousTimeRange, filters }),
    ])

    const currentFilled = this.buildTrendPoints(
      currentSeries,
      currentByModelSeries,
      win.currentStartMs,
      win.currentBucketCount,
      win.bucketMs,
      win.bucket,
      tzOffsetMinutes
    )

    const previousFilled = this.buildTrendPoints(
      previousSeries,
      previousByModelSeries,
      win.previousStartMs,
      win.previousBucketCount,
      win.bucketMs,
      win.bucket,
      tzOffsetMinutes
    )

    const totals: OverviewSevenDayTotals = {
      totalTokens: currentSummary.totalTokens,
      estimatedCostUsd: this.modelPricingService.estimateUsagesCost(currentFilled.allModelEntries)
        .estimatedCostUsd,
      turnCount: currentSummary.turnCount,
      requestCount: currentSummary.requestCount,
    }

    const previousTotals: OverviewSevenDayTotals = {
      totalTokens: previousSummary.totalTokens,
      estimatedCostUsd: this.modelPricingService.estimateUsagesCost(previousFilled.allModelEntries)
        .estimatedCostUsd,
      turnCount: previousSummary.turnCount,
      requestCount: previousSummary.requestCount,
    }

    const comparison: OverviewComparisonDeltas = {
      totalTokensDeltaRate: computeDeltaRate(totals.totalTokens, previousTotals.totalTokens),
      estimatedCostDeltaRate: computeDeltaRate(
        totals.estimatedCostUsd,
        previousTotals.estimatedCostUsd
      ),
      turnCountDeltaRate: computeDeltaRate(totals.turnCount, previousTotals.turnCount),
      requestCountDeltaRate: computeDeltaRate(totals.requestCount, previousTotals.requestCount),
    }

    return {
      range,
      bucket: win.bucket,
      generatedAt: win.generatedAt,
      tzOffsetMinutes,
      timeRange: win.timeRange,
      previousTimeRange: win.previousTimeRange,
      points: currentFilled.points,
      previousPoints: previousFilled.points,
      totals,
      previousTotals,
      comparison,
    }
  }

  private buildTrendPoints(
    series: readonly TelemetryTimeSeriesPoint[],
    byModelSeries: readonly TelemetryTimeSeriesPoint[],
    startMs: number,
    bucketCount: number,
    bucketMs: number,
    bucket: '1h' | '1d',
    tzOffsetMinutes: number
  ): { points: OverviewTrendPoint[]; allModelEntries: ModelUsageEntry[] } {
    const byBucketMs = indexSeriesByBucketMs(series)
    const modelEntriesByBucketMs = groupModelUsageEntriesByBucketMs(byModelSeries)
    const allModelEntries: ModelUsageEntry[] = []
    const points: OverviewTrendPoint[] = []

    for (let index = 0; index < bucketCount; index++) {
      const bucketStartMs = startMs + index * bucketMs
      const point = byBucketMs.get(bucketStartMs)
      const bucketModelEntries = modelEntriesByBucketMs.get(bucketStartMs) ?? []
      allModelEntries.push(...bucketModelEntries)

      const outputTokens = point?.outputTokens ?? 0
      const reasoningTokens = Math.min(outputTokens, point?.reasoningTokens ?? 0)
      const normalOutputTokens = Math.max(0, outputTokens - reasoningTokens)
      const estimatedCostUsd =
        bucketModelEntries.length > 0
          ? this.modelPricingService.estimateUsagesCost(bucketModelEntries).estimatedCostUsd
          : 0

      points.push({
        bucketStart: new Date(bucketStartMs).toISOString(),
        label: formatLocalTrendBucketLabel(bucketStartMs, tzOffsetMinutes, bucket),
        totalTokens: point?.totalTokens ?? 0,
        inputTokens: point?.inputTokens ?? 0,
        normalOutputTokens,
        reasoningTokens,
        cacheReadTokens: point?.cacheReadTokens ?? 0,
        cacheWriteTokens: point?.cacheWriteTokens ?? 0,
        estimatedCostUsd,
        turnCount: point?.turnCount ?? 0,
        requestCount: point?.requestCount ?? 0,
      })
    }

    return { points, allModelEntries }
  }

  private async buildOverviewRankingsResponse(
    filters: TelemetryFilter,
    scope:
      | { mode: 'personal'; userId: number }
      | {
          mode: 'organization'
          members: Array<{
            userId: number
            displayName: string
            avatarUrl: string | null
            initials: string
          }>
        },
    params: OverviewRankingsQueryParams
  ): Promise<OverviewRankingsResponse> {
    const range: OverviewTrendRange = params.range ?? 'last_7d'
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const win = resolveOverviewTrendWindow(range, tzOffsetMinutes)
    const thirdDimension = scope.mode === 'personal' ? 'deviceId' : 'ownerUserId'
    const thirdPrimaryLimit =
      scope.mode === 'organization'
        ? Math.max(scope.members.length, RANKING_PRIMARY_LIMIT)
        : RANKING_PRIMARY_LIMIT
    const thirdModelPairLimit =
      scope.mode === 'organization'
        ? Math.max(scope.members.length * 20, RANKING_MODEL_PAIR_LIMIT)
        : RANKING_MODEL_PAIR_LIMIT

    const [
      summary,
      modelBreakdowns,
      harnessBreakdowns,
      harnessModelBreakdowns,
      thirdBreakdowns,
      thirdModelBreakdowns,
      personalDevices,
    ] = await Promise.all([
      this.telemetryStore.querySummary({ timeRange: win.timeRange, filters }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'model',
        filters,
        limit: COST_MODEL_BREAKDOWN_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'harness',
        filters,
        limit: RANKING_PRIMARY_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: 'harness',
        secondaryDimension: 'model',
        filters,
        limit: RANKING_MODEL_PAIR_LIMIT,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: thirdDimension,
        filters,
        limit: thirdPrimaryLimit,
      }),
      this.telemetryStore.queryBreakdown({
        timeRange: win.timeRange,
        dimension: thirdDimension,
        secondaryDimension: 'model',
        filters,
        limit: thirdModelPairLimit,
      }),
      scope.mode === 'personal'
        ? this.deviceRepository.listPersonalByOwner(scope.userId)
        : Promise.resolve<Device[]>([]),
    ])

    const models = buildModelRankingItems(modelBreakdowns, this.modelPricingService)
    const harnesses = buildDimensionRankingItems({
      primaryBreakdowns: harnessBreakdowns,
      dimensionModelBreakdowns: harnessModelBreakdowns,
      modelPricingService: this.modelPricingService,
      resolveLabel: (key) => key,
    })

    const totalCostUsd =
      this.modelPricingService.estimateBreakdownCost(modelBreakdowns).estimatedCostUsd

    const baseResponse: OverviewRankingsResponse = {
      range,
      generatedAt: win.generatedAt,
      tzOffsetMinutes,
      timeRange: win.timeRange,
      totals: {
        totalTokens: summary.totalTokens,
        estimatedCostUsd: totalCostUsd,
      },
      models,
      harnesses,
    }

    if (scope.mode === 'personal') {
      const deviceNameById = new Map<string, string>(
        personalDevices.map((device) => [device.id, device.name])
      )
      baseResponse.devices = buildDimensionRankingItems({
        primaryBreakdowns: thirdBreakdowns,
        dimensionModelBreakdowns: thirdModelBreakdowns,
        modelPricingService: this.modelPricingService,
        resolveLabel: (id) => deviceNameById.get(id) ?? formatFallbackDeviceName(id),
      })
    } else {
      const memberById = new Map(
        scope.members.map((member) => [String(member.userId), member] as const)
      )
      baseResponse.members = buildDimensionRankingItems({
        primaryBreakdowns: thirdBreakdowns,
        dimensionModelBreakdowns: thirdModelBreakdowns,
        modelPricingService: this.modelPricingService,
        resolveLabel: (id) => memberById.get(id)?.displayName ?? `成员 #${id}`,
        resolveMeta: (id) => {
          const member = memberById.get(id)
          if (!member) return undefined
          return {
            avatarUrl: member.avatarUrl,
            initials: member.initials,
          }
        },
      })
    }

    return baseResponse
  }

  private async buildOverviewHeatmapResponse(
    filters: TelemetryFilter,
    params: OverviewHeatmapQueryParams
  ): Promise<OverviewHeatmapResponse> {
    const tzOffsetMinutes = normalizeTzOffsetMinutes(params.tzOffsetMinutes)
    const win = resolveActivityHeatmapWindow(tzOffsetMinutes)

    const [dailySeries, dailyByModelSeries] = await Promise.all([
      this.telemetryStore.queryTimeSeries({
        timeRange: win.timeRange,
        bucket: '1d',
        tzOffsetMinutes,
        filters,
      }),
      this.telemetryStore.queryTimeSeries({
        timeRange: win.timeRange,
        bucket: '1d',
        tzOffsetMinutes,
        filters,
        groupBy: ['model'],
      }),
    ])

    const { days, summary } = buildActivityHeatmap({
      startMs: win.startMs,
      tzOffsetMinutes,
      dailySeries,
      dailyByModelSeries,
      modelPricingService: this.modelPricingService,
    })

    return {
      generatedAt: win.generatedAt,
      tzOffsetMinutes,
      timeRange: win.timeRange,
      days,
      summary,
    }
  }
}

function normalizeTzOffsetMinutes(rawOffset: number | undefined): number {
  if (typeof rawOffset !== 'number' || !Number.isFinite(rawOffset)) {
    return 0
  }
  return Math.max(-720, Math.min(840, Math.trunc(rawOffset)))
}

function resolveOverviewWindows(tzOffsetMinutes: number, nowMs = Date.now()) {
  const offsetMs = tzOffsetMinutes * 60_000
  const localTodayStartMs = Math.floor((nowMs + offsetMs) / DAY_MS) * DAY_MS
  const todayStartMs = localTodayStartMs - offsetMs
  const elapsedMs = Math.min(DAY_MS, Math.max(1_000, nowMs - todayStartMs))

  const todayRange: TelemetryTimeRange = {
    from: new Date(todayStartMs).toISOString(),
    to: new Date(todayStartMs + elapsedMs).toISOString(),
  }

  const yesterdayStartMs = todayStartMs - DAY_MS
  const yesterdayRange: TelemetryTimeRange = {
    from: new Date(yesterdayStartMs).toISOString(),
    to: new Date(yesterdayStartMs + elapsedMs).toISOString(),
  }

  const sevenDayStartMs = todayStartMs - (OVERVIEW_TREND_DAYS - 1) * DAY_MS
  const sevenDayEndMs = todayStartMs + DAY_MS
  const sevenDayRange: TelemetryTimeRange = {
    from: new Date(sevenDayStartMs).toISOString(),
    to: new Date(sevenDayEndMs).toISOString(),
  }

  const prevSevenDayStartMs = sevenDayStartMs - OVERVIEW_TREND_DAYS * DAY_MS
  const prevSevenDayRange: TelemetryTimeRange = {
    from: new Date(prevSevenDayStartMs).toISOString(),
    to: new Date(sevenDayStartMs).toISOString(),
  }

  return {
    generatedAt: new Date(nowMs).toISOString(),
    todayRange,
    yesterdayRange,
    sevenDayStartMs,
    sevenDayRange,
    prevSevenDayRange,
  }
}

function formatLocalDateLabel(bucketStartMs: number, tzOffsetMinutes: number): string {
  const shifted = new Date(bucketStartMs + tzOffsetMinutes * 60_000)
  const year = shifted.getUTCFullYear()
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function indexSeriesByBucketMs(
  points: readonly TelemetryTimeSeriesPoint[]
): Map<number, TelemetryTimeSeriesPoint> {
  const map = new Map<number, TelemetryTimeSeriesPoint>()
  for (const point of points) {
    const parsedMs = Date.parse(point.bucketStart)
    if (!Number.isNaN(parsedMs)) {
      map.set(parsedMs, point)
    }
  }
  return map
}

function groupModelUsageEntriesByBucketMs(
  points: readonly TelemetryTimeSeriesPoint[]
): Map<number, ModelUsageEntry[]> {
  const map = new Map<number, ModelUsageEntry[]>()
  for (const point of points) {
    const parsedMs = Date.parse(point.bucketStart)
    if (Number.isNaN(parsedMs)) {
      continue
    }
    const list = map.get(parsedMs) ?? []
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
    map.set(parsedMs, list)
  }
  return map
}

function computeDeltaRate(today: number, yesterday: number): number | null {
  if (!Number.isFinite(yesterday) || yesterday <= 0) {
    return null
  }
  const rate = (today - yesterday) / yesterday
  return Math.round(rate * 10_000) / 10_000
}

function resolveTimeWindow(
  rawRange: TelemetryRangePreset | undefined,
  rawBucket: TimeBucketInterval | undefined
) {
  const range: TelemetryRangePreset = rawRange ?? '7d'
  const bucket: TimeBucketInterval = rawBucket ?? DEFAULT_BUCKET_BY_RANGE[range]
  const bucketMs = BUCKET_SECONDS[bucket] * 1000
  const toMs = Math.ceil(Date.now() / bucketMs) * bucketMs
  const fromMs = toMs - RANGE_MS[range]
  const timeRange: TelemetryTimeRange = {
    from: new Date(fromMs).toISOString(),
    to: new Date(toMs).toISOString(),
  }

  return { range, bucket, bucketMs, fromMs, toMs, timeRange }
}

function zeroFillTimeSeries(
  points: TelemetryTimeSeriesPoint[],
  fromMs: number,
  toMs: number,
  bucketMs: number
): TelemetryTimeSeriesPoint[] {
  const byBucketMs = new Map<number, TelemetryTimeSeriesPoint>()
  for (const point of points) {
    const parsedMs = Date.parse(point.bucketStart)
    if (!Number.isNaN(parsedMs)) {
      byBucketMs.set(parsedMs, point)
    }
  }

  const filled: TelemetryTimeSeriesPoint[] = []
  for (let ts = fromMs; ts < toMs; ts += bucketMs) {
    const existing = byBucketMs.get(ts)
    if (existing) {
      filled.push(existing)
    } else {
      filled.push({
        bucketStart: new Date(ts).toISOString(),
        dimensions: {},
        eventCount: 0,
        requestCount: 0,
        turnCount: 0,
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
      })
    }
  }

  return filled
}

function computeClampedRate(numerator: number, denominator: number): number {
  if (denominator <= 0 || numerator <= 0) {
    return 0
  }
  const ratio = numerator / denominator
  return Math.min(1, Math.max(0, ratio))
}

function formatFallbackDeviceName(deviceId: string): string {
  return deviceId.slice(0, 8)
}
