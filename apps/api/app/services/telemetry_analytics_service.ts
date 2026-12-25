import { inject } from '@adonisjs/core'
import type {
  OrganizationAnalyticsDashboardResponse,
  OrganizationAnalyticsMemberItem,
  OrganizationAnalyticsQueryParams,
  OrganizationAnalyticsSummary,
  PersonalAnalyticsDashboardResponse,
  PersonalAnalyticsQueryParams,
  PersonalAnalyticsSummary,
  TelemetryAnalyticsDeviceOption,
  TelemetryBreakdownItem,
  TelemetryFilter,
  TelemetryRangePreset,
  TelemetryRecentTurnItem,
  TelemetryTimeRange,
  TelemetryTimeSeriesPoint,
  TimeBucketInterval,
} from '@toktaken/shared'
import { OrganizationNotFoundException } from '#exceptions/organization_exception'
import type Device from '#models/device'
import DeviceRepository from '#repositories/device_repository'
import OrganizationRepository from '#repositories/organization_repository'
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
const RECENT_TURNS_LIMIT = 20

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
    private readonly organizationRepository: OrganizationRepository
  ) {}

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
