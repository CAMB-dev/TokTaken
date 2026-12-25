<script setup lang="ts">
import { computed } from 'vue'
import {
  BUCKET_OPTIONS,
  RANGE_OPTIONS,
  useAnalyticsFilters,
} from '~/composables/shared/useAnalyticsFilters'
import { useOrganizationAnalyticsDashboard } from '~/composables/shared/useOrganizationAnalyticsDashboard'
import { formatUtcOffset } from '~/lib/telemetry-format'

const props = defineProps<{
  organizationId: number
  organizationName: string
}>()

const { range, bucket, filters, setFilter, toggleFilter, resetFilters } = useAnalyticsFilters()

const orgFilters = computed(() => ({
  harness: filters.value.harness,
  model: filters.value.model,
  requestType: filters.value.requestType,
}))

const orgQueryParams = computed(() => ({
  range: range.value,
  bucket: bucket.value,
  ...orgFilters.value,
}))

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
} = useOrganizationAnalyticsDashboard(() => props.organizationId, orgQueryParams)

const headerDescription = computed(
  () => `${dashboard.value?.organization.name ?? props.organizationName} · 全员聚合用量 · ${formatUtcOffset()}`
)
</script>

<template>
  <div>
    <PageHeader title="Token 统计" :description="headerDescription">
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
    <div v-else-if="isEmpty" class="ds-card">
      <EmptyState
        icon="groups"
        title="这段时间还没有成员的 Token 记录"
        description="组织视图汇总全员已上报的聚合数据。邀请更多成员加入，或先为你的个人设备接入密钥。"
      >
        <div class="flex flex-wrap justify-center gap-3">
          <NuxtLink :to="`/organizations/${organizationId}`" class="ds-btn ds-btn--filled">
            管理成员与邀请
          </NuxtLink>
          <NuxtLink to="/devices" class="ds-btn ds-btn--tonal">查看接入步骤</NuxtLink>
        </div>
      </EmptyState>
    </div>

    <div v-else-if="dashboard" class="space-y-5">
      <OrganizationFilterBar
        :filters="orgFilters"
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
              :selected-key="orgFilters.model"
              @select="(key) => toggleFilter('model', key)"
            />
          </SectionPanel>
          <OrganizationDimensionBreakdownCard
            class="@min-[700px]/page:col-span-2 @min-[1100px]/page:col-span-7 @min-[1600px]/page:col-span-3"
            :breakdowns="dashboard.breakdowns"
            :filters="orgFilters"
            @toggle-filter="toggleFilter"
          />
          <OrganizationMemberUsageCard
            class="@min-[700px]/page:col-span-2 @min-[1100px]/page:col-span-12 @min-[1600px]/page:col-span-9"
            :members="dashboard.members"
            :total-tokens="dashboard.summary.totalTokens"
            :member-count="dashboard.summary.memberCount"
            :active-member-count="dashboard.summary.activeMemberCount"
          />
        </div>
      </div>
    </div>
  </div>
</template>
