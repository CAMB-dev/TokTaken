<script setup lang="ts">
import type { OverviewTrendRange } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useOrganizationOverviewQuery } from '~/composables/queries/useOrganizationOverviewQuery'
import { useOrganizationRealtimeQuery } from '~/composables/queries/useOrganizationRealtimeQuery'
import { useOrganizationTrendQuery } from '~/composables/queries/useOrganizationTrendQuery'
import { formatLocalTimeHHmm } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
}>()

const trendRange = ref<OverviewTrendRange>('last_7d')
const rankingRange = ref<OverviewTrendRange>('today')

const { user } = useAuthSessionQuery()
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

const analyticsTo = computed(() =>
  overview.value ? `/org/${overview.value.organization.slug}/analytics` : undefined
)
</script>

<template>
  <div>
    <div v-if="isInitialLoading" class="space-y-5">
      <OverviewKpiSkeleton />
      <OverviewChartsSkeleton />
    </div>
    <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
    <div v-else-if="overview" class="space-y-5">
      <OrganizationOverviewKpiGrid
        :today="overview.today"
        :yesterday-same-time="overview.yesterdaySameTime"
        :comparison="overview.comparison"
        :viewer-ranking="overview.viewerRanking"
        :member-count="overview.organization.memberCount"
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

      <div class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-12">
        <OrganizationMemberLeaderboardCard
          v-model:range="rankingRange"
          class="@min-[1100px]/page:col-span-8 @min-[1100px]/page:max-h-[840px]"
          :organization-id="organizationId"
          :organization-slug="overview.organization.slug"
          :current-user-id="user?.id ?? null"
        />
        <div
          class="flex min-w-0 flex-col gap-5 @min-[1100px]/page:col-span-4 @min-[1100px]/page:max-h-[840px]"
        >
          <OrganizationDistributionCard
            v-model:range="rankingRange"
            class="min-h-0 flex-auto"
            :organization-id="organizationId"
            dimension="models"
          />
          <OrganizationDistributionCard
            v-model:range="rankingRange"
            class="min-h-0 flex-auto"
            :organization-id="organizationId"
            dimension="harnesses"
          />
        </div>
      </div>

      <OverviewActivityHeatmapCard scope="organization" :organization-id="organizationId" />
    </div>
  </div>
</template>
