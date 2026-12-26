<script setup lang="ts">
import { computed } from 'vue'
import { useOrganizationOverviewQuery } from '~/composables/queries/useOrganizationOverviewQuery'
import { formatLocalTimeHHmm } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
}>()

const { overview, isInitialLoading, isLoadFailed, errorMessage, refetch } =
  useOrganizationOverviewQuery(() => props.organizationId)

const cutoffTime = computed(() =>
  overview.value ? formatLocalTimeHHmm(overview.value.generatedAt) : ''
)
</script>

<template>
  <div>
    <OverviewKpiSkeleton v-if="isInitialLoading" />
    <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
    <OrganizationOverviewKpiGrid
      v-else-if="overview"
      :today="overview.today"
      :yesterday-same-time="overview.yesterdaySameTime"
      :comparison="overview.comparison"
      :viewer-ranking="overview.viewerRanking"
      :member-count="overview.organization.memberCount"
      :cutoff-time="cutoffTime"
    />
  </div>
</template>
