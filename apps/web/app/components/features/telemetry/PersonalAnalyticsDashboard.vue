<script setup lang="ts">
import { useAnalyticsDashboard } from '~/composables/shared/useAnalyticsDashboard'
import {
  BUCKET_OPTIONS,
  RANGE_OPTIONS,
  useAnalyticsFilters,
} from '~/composables/shared/useAnalyticsFilters'
import { formatUtcOffset } from '~/lib/telemetry-format'

const { range, bucket, filters, queryParams, setFilter, toggleFilter, resetFilters } =
  useAnalyticsFilters()
const {
  dashboard,
  hasFilters,
  isEmpty,
  isFetching,
  isPlaceholderData,
  isInitialLoading,
  isLoadFailed,
  isRefreshFailed,
  errorMessage,
  refetch,
} = useAnalyticsDashboard(queryParams)
</script>

<template>
  <div>
    <PageHeader title="Token 统计" :description="`个人用量 · ${formatUtcOffset()}`">
      <template #actions>
        <MenuSelect v-model="range" label="时间范围" :options="RANGE_OPTIONS" />
        <MenuSelect v-model="bucket" label="时间粒度" :options="BUCKET_OPTIONS" />
        <button
          type="button"
          class="ds-btn ds-btn--icon"
          aria-label="刷新"
          title="刷新"
          :disabled="isFetching"
          @click="refetch()"
        >
          <SpinnerIcon v-if="isFetching" :size="24" />
          <GoogleIcon v-else name="refresh" :size="24" />
        </button>
      </template>
    </PageHeader>

    <AnalyticsSkeleton v-if="isInitialLoading" />
    <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
    <AnalyticsEmptyState v-else-if="isEmpty" />

    <div v-else-if="dashboard" class="space-y-5">
      <AnalyticsFilterBar
        :filters="filters"
        :filter-options="dashboard.filterOptions"
        :has-filters="hasFilters"
        @update:filter="setFilter"
        @reset-filters="resetFilters"
      />
      <InlineAlert v-if="isRefreshFailed" title="刷新失败，当前显示的是上次的数据">
        {{ errorMessage }}
      </InlineAlert>

      <div :class="['space-y-5 transition-opacity', isPlaceholderData && 'opacity-60']">
        <AnalyticsKpiGrid :summary="dashboard.summary" />
        <div class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1100px]/page:grid-cols-12">
          <TokenTrendChartCard
            class="@min-[700px]/page:col-span-2 @min-[1100px]/page:col-span-8 @min-[1600px]/page:col-span-6"
            :points="dashboard.timeSeries"
            :bucket="dashboard.bucket"
          />
          <TokenCompositionCard
            class="@min-[1100px]/page:col-span-4 @min-[1600px]/page:col-span-3"
            :summary="dashboard.summary"
          />
          <SectionPanel
            title="模型"
            description="点击可筛选整页"
            class="@min-[1100px]/page:col-span-5 @min-[1600px]/page:col-span-3"
          >
            <DimensionBreakdownList
              :items="dashboard.breakdowns.models"
              :selected-key="filters.model"
              @select="(key) => toggleFilter('model', key)"
            />
          </SectionPanel>
          <DimensionBreakdownCard
            class="@min-[700px]/page:col-span-2 @min-[1100px]/page:col-span-7 @min-[1600px]/page:col-span-3"
            :breakdowns="dashboard.breakdowns"
            :filters="filters"
            @toggle-filter="toggleFilter"
          />
          <RecentTurnsCard
            class="@min-[700px]/page:col-span-2 @min-[1100px]/page:col-span-12 @min-[1600px]/page:col-span-9"
            :turns="dashboard.recentTurns"
          />
        </div>
      </div>
    </div>
  </div>
</template>
