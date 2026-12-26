<script setup lang="ts">
import type { OverviewTrendRange } from '@toktaken/shared'
import type { OverviewCoverageCard } from '~/components/features/console/OverviewTodayKpiGrid.vue'
import { computed, ref } from 'vue'
import { useOrganizationOverviewQuery } from '~/composables/queries/useOrganizationOverviewQuery'
import { useOrganizationRealtimeQuery } from '~/composables/queries/useOrganizationRealtimeQuery'
import { useOrganizationTrendQuery } from '~/composables/queries/useOrganizationTrendQuery'
import { formatExactNumber, formatLocalTimeHHmm } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
  organizationSlug: string
}>()

const analyticsTo = computed(() => `/org/${encodeURIComponent(props.organizationSlug)}/analytics`)

const trendRange = ref<OverviewTrendRange>('last_7d')

const { overview, isInitialLoading, isLoadFailed, errorMessage, refetch } =
  useOrganizationOverviewQuery(() => props.organizationId)

const {
  trend,
  isInitialLoading: isTrendLoading,
  isFetching: isTrendFetching,
  isLoadFailed: isTrendError,
  refetch: refetchTrend,
} = useOrganizationTrendQuery(() => props.organizationId, trendRange)

const {
  realtime,
  isInitialLoading: isRealtimeLoading,
  isLoadFailed: isRealtimeError,
  refetch: refetchRealtime,
} = useOrganizationRealtimeQuery(() => props.organizationId)

const cutoffTime = computed(() =>
  overview.value ? formatLocalTimeHHmm(overview.value.generatedAt) : ''
)

const coverageCard = computed<OverviewCoverageCard | null>(() => {
  if (!overview.value) return null
  return {
    title: '成员与项目',
    icon: 'groups',
    primaryCount: overview.value.today.activeMemberCount,
    primaryUnit: '位',
    primaryLabel: '活跃成员',
    secondaryCount: overview.value.today.activeProjectCount,
    secondaryUnit: '个',
    secondaryLabel: '活跃项目',
    footerLabel: '组织成员',
    footerValue: `${formatExactNumber(overview.value.organization.memberCount)} 位`,
  }
})
</script>

<template>
  <div>
    <div v-if="isInitialLoading" class="space-y-5">
      <OverviewKpiSkeleton />
      <OverviewChartsSkeleton />
    </div>
    <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
    <div v-else-if="overview && coverageCard" class="space-y-5">
      <OverviewTodayKpiGrid
        :today="overview.today"
        :yesterday-same-time="overview.yesterdaySameTime"
        :comparison="overview.comparison"
        :coverage-card="coverageCard"
        :cutoff-time="cutoffTime"
      />
      <div class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-12">
        <OverviewTrendCard
          v-model:range="trendRange"
          class="@min-[1100px]/page:col-span-8"
          :trend="trend"
          :is-loading="isTrendLoading"
          :is-fetching="isTrendFetching"
          :is-error="isTrendError"
          :analytics-to="analyticsTo"
          @retry="refetchTrend()"
        />
        <OverviewRealtimeCard
          class="@min-[1100px]/page:col-span-4"
          scope="organization"
          :realtime="realtime"
          :is-loading="isRealtimeLoading"
          :is-error="isRealtimeError"
          @retry="refetchRealtime()"
        />
      </div>
      <OverviewRankingsGrid scope="organization" :organization-id="organizationId" />
      <OverviewActivityHeatmapCard scope="organization" :organization-id="organizationId" />
    </div>
  </div>
</template>
