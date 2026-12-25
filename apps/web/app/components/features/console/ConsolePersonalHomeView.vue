<script setup lang="ts">
import { computed } from 'vue'
import { useAnalyticsDashboard } from '~/composables/shared/useAnalyticsDashboard'

const { dashboard, isInitialLoading, isLoadFailed, isEmpty, errorMessage, refetch } =
  useAnalyticsDashboard(() => ({ range: '7d', bucket: '6h' }))

const topModels = computed(() => dashboard.value?.breakdowns.models.slice(0, 5) ?? [])
</script>

<template>
  <div>
    <PageHeader title="概览" description="个人 Token 用量，近 7 天">
      <template #actions>
        <NuxtLink to="/analytics" class="ds-btn ds-btn--tonal">查看 Token 统计</NuxtLink>
      </template>
    </PageHeader>

    <div class="space-y-5">
      <AnalyticsSkeleton v-if="isInitialLoading" />
      <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
      <AnalyticsEmptyState v-else-if="isEmpty" />
      <template v-else-if="dashboard">
        <AnalyticsKpiGrid :summary="dashboard.summary" />
        <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
          <TokenTrendChartCard
            class="@min-[1100px]/page:col-span-8"
            :points="dashboard.timeSeries"
            :bucket="dashboard.bucket"
          />
          <SectionPanel title="用量最多的模型" class="@min-[1100px]/page:col-span-4">
            <DimensionBreakdownList
              :items="topModels"
              :total-tokens="dashboard.summary.totalTokens"
              :interactive="false"
            />
          </SectionPanel>
        </div>
      </template>

      <ConsoleShortcutList />
    </div>
  </div>
</template>
