<script setup lang="ts">
import type {
  PersonalAnalyticsQueryParams,
  TelemetryRangePreset,
  TelemetryRequestType,
} from '@toktaken/shared'
import type { AnalyticsBucketOption } from '~/lib/telemetry-format'
import { computed, reactive, ref } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { usePersonalAnalyticsQuery } from '~/composables/queries/usePersonalAnalyticsQuery'
import { defaultBucketForRange } from '~/lib/telemetry-format'

const range = ref<TelemetryRangePreset>('7d')
const bucket = ref<AnalyticsBucketOption>(defaultBucketForRange('7d'))

const filters = reactive<{
  deviceId?: string
  harness?: string
  model?: string
  requestType?: TelemetryRequestType
}>({})

const queryParams = computed<PersonalAnalyticsQueryParams>(() => ({
  range: range.value,
  bucket: bucket.value,
  deviceId: filters.deviceId,
  harness: filters.harness,
  model: filters.model,
  requestType: filters.requestType,
}))

const { dashboard, isPending, isFetching, isError, error, refetch } =
  usePersonalAnalyticsQuery(queryParams)

const hasActiveFilters = computed(() =>
  Boolean(filters.deviceId || filters.harness || filters.model || filters.requestType)
)

const isCompletelyEmpty = computed(() => {
  const data = dashboard.value
  if (!data || hasActiveFilters.value) return false
  return (
    data.summary.totalTokens === 0 &&
    data.summary.requestCount === 0 &&
    data.summary.turnCount === 0
  )
})

function handleRangeChange(nextRange: TelemetryRangePreset) {
  range.value = nextRange
  bucket.value = defaultBucketForRange(nextRange)
}

function handleFilterUpdate(
  key: 'deviceId' | 'harness' | 'model' | 'requestType',
  value: string | undefined
) {
  if (key === 'requestType') {
    filters.requestType = value as TelemetryRequestType | undefined
    return
  }
  filters[key] = value
}

function handleToggleCrossFilter(
  key: 'deviceId' | 'harness' | 'model' | 'requestType',
  value: string
) {
  const current = filters[key]
  handleFilterUpdate(key, current === value ? undefined : value)
}

function handleResetFilters() {
  filters.deviceId = undefined
  filters.harness = undefined
  filters.model = undefined
  filters.requestType = undefined
}

const errorMessage = computed(() => {
  const err = error.value as { data?: { error?: { message?: string } }; message?: string } | null
  return err?.data?.error?.message ?? err?.message ?? '无法获取个人 Token 统计数据，请稍后重试。'
})
</script>

<template>
  <div class="space-y-5">
    <AnalyticsFilterBar
      :range="range"
      :bucket="bucket"
      :filters="filters"
      :filter-options="dashboard?.filterOptions"
      :is-fetching="isFetching"
      @update:range="handleRangeChange"
      @update:bucket="bucket = $event"
      @update:filter="handleFilterUpdate"
      @reset-filters="handleResetFilters"
      @refresh="refetch()"
    />

    <AnalyticsSkeleton v-if="isPending && !dashboard" />

    <Alert v-else-if="isError && !dashboard" variant="destructive" class="rounded-3xl bg-card p-5">
      <GoogleIcon name="error" :size="20" />
      <AlertTitle>加载 Token 统计失败</AlertTitle>
      <AlertDescription class="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span>{{ errorMessage }}</span>
        <Button variant="outline" size="sm" class="rounded-full" @click="refetch()">
          重新加载
        </Button>
      </AlertDescription>
    </Alert>

    <AnalyticsEmptyState v-else-if="isCompletelyEmpty" />

    <div v-else-if="dashboard" class="space-y-5">
      <AnalyticsKpiGrid :summary="dashboard.summary" />

      <div class="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div class="xl:col-span-8">
          <TokenTrendChartCard
            :points="dashboard.timeSeries"
            :bucket="dashboard.bucket"
          />
        </div>
        <div class="xl:col-span-4">
          <CacheTtlBreakdownCard :summary="dashboard.summary" />
        </div>
      </div>

      <AnalyticsBreakdownsSection
        :breakdowns="dashboard.breakdowns"
        :filters="filters"
        @toggle-filter="handleToggleCrossFilter"
      />

      <RecentTurnsCard :turns="dashboard.recentTurns" />
    </div>
  </div>
</template>
