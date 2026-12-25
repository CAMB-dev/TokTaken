<script setup lang="ts">
import { computed } from 'vue'
import { useOrganizationAnalyticsDashboard } from '~/composables/shared/useOrganizationAnalyticsDashboard'

const props = defineProps<{
  organizationId: number
  organizationName: string
}>()

const { dashboard, isInitialLoading, isLoadFailed, isEmpty, errorMessage, refetch } =
  useOrganizationAnalyticsDashboard(
    () => props.organizationId,
    () => ({ range: '7d', bucket: '6h' })
  )

const topModels = computed(() => dashboard.value?.breakdowns.models.slice(0, 5) ?? [])
const headerDescription = computed(
  () => `${dashboard.value?.organization.name ?? props.organizationName} · 全员聚合用量，近 7 天`
)
</script>

<template>
  <div>
    <PageHeader title="概览" :description="headerDescription">
      <template #actions>
        <NuxtLink :to="`/organizations/${organizationId}`" class="ds-btn ds-btn--outlined">
          成员与邀请
        </NuxtLink>
        <NuxtLink to="/analytics" class="ds-btn ds-btn--tonal">查看 Token 统计</NuxtLink>
      </template>
    </PageHeader>

    <div class="space-y-5">
      <AnalyticsSkeleton v-if="isInitialLoading" />
      <AnalyticsLoadError v-else-if="isLoadFailed" :message="errorMessage" @retry="refetch()" />
      <div v-else-if="isEmpty" class="ds-card">
        <EmptyState
          icon="groups"
          title="近 7 天还没有成员的 Token 记录"
          description="组织视图自动汇总全员的聚合用量。邀请成员加入，或先为你的个人设备接入密钥。"
        >
          <NuxtLink :to="`/organizations/${organizationId}`" class="ds-btn ds-btn--filled">
            管理成员与邀请
          </NuxtLink>
        </EmptyState>
      </div>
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
