<script setup lang="ts">
import type { OverviewTrendRange } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { useOverviewRankingsQuery } from '~/composables/queries/useOverviewRankingsQuery'
import { getTrendRangeMeta } from '~/lib/overview-charts'

const props = defineProps<{
  scope: 'personal' | 'organization'
  organizationId?: number
}>()

const modelRange = ref<OverviewTrendRange>('last_7d')
const harnessRange = ref<OverviewTrendRange>('last_7d')
const thirdRange = ref<OverviewTrendRange>('last_7d')

const modelQuery = useOverviewRankingsQuery({
  scope: () => props.scope,
  organizationId: () => props.organizationId,
  range: modelRange,
})

const harnessQuery = useOverviewRankingsQuery({
  scope: () => props.scope,
  organizationId: () => props.organizationId,
  range: harnessRange,
})

const thirdQuery = useOverviewRankingsQuery({
  scope: () => props.scope,
  organizationId: () => props.organizationId,
  range: thirdRange,
})

const modelRangeLabel = computed(
  () => getTrendRangeMeta(modelQuery.rankings.value?.range ?? modelRange.value).label
)
const harnessRangeLabel = computed(
  () => getTrendRangeMeta(harnessQuery.rankings.value?.range ?? harnessRange.value).label
)
const thirdRangeLabel = computed(
  () => getTrendRangeMeta(thirdQuery.rankings.value?.range ?? thirdRange.value).label
)

const thirdCard = computed(() =>
  props.scope === 'organization'
    ? {
        title: '成员排行',
        icon: 'groups',
        items: thirdQuery.rankings.value?.members ?? [],
        emptyText: `${thirdRangeLabel.value}暂无成员用量数据`,
        footerActionLabel: undefined,
        footerActionTo: undefined,
      }
    : {
        title: '设备排行',
        icon: 'devices',
        items: thirdQuery.rankings.value?.devices ?? [],
        emptyText: `${thirdRangeLabel.value}暂无设备用量数据`,
        footerActionLabel: '管理设备',
        footerActionTo: '/devices',
      }
)
</script>

<template>
  <div
    class="grid items-stretch gap-5 @min-[1100px]/page:grid-cols-3"
    aria-label="多维度用量排行"
  >
    <OverviewRankingCard
      v-model:range="modelRange"
      title="模型排行"
      icon="psychology"
      uppercase-top-label
      :items="modelQuery.rankings.value?.models ?? []"
      :totals="modelQuery.rankings.value?.totals"
      :is-loading="modelQuery.isInitialLoading.value"
      :is-fetching="modelQuery.isFetching.value"
      :is-error="modelQuery.isLoadFailed.value"
      :empty-text="`${modelRangeLabel}暂无模型用量数据`"
      @retry="modelQuery.refetch()"
    />

    <OverviewRankingCard
      v-model:range="harnessRange"
      title="Harness 排行"
      icon="hub"
      uppercase-top-label
      :items="harnessQuery.rankings.value?.harnesses ?? []"
      :totals="harnessQuery.rankings.value?.totals"
      :is-loading="harnessQuery.isInitialLoading.value"
      :is-fetching="harnessQuery.isFetching.value"
      :is-error="harnessQuery.isLoadFailed.value"
      :empty-text="`${harnessRangeLabel}暂无 Harness 用量数据`"
      @retry="harnessQuery.refetch()"
    />

    <OverviewRankingCard
      v-model:range="thirdRange"
      :title="thirdCard.title"
      :icon="thirdCard.icon"
      :items="thirdCard.items"
      :totals="thirdQuery.rankings.value?.totals"
      :is-loading="thirdQuery.isInitialLoading.value"
      :is-fetching="thirdQuery.isFetching.value"
      :is-error="thirdQuery.isLoadFailed.value"
      :empty-text="thirdCard.emptyText"
      :footer-action-label="thirdCard.footerActionLabel"
      :footer-action-to="thirdCard.footerActionTo"
      @retry="thirdQuery.refetch()"
    />
  </div>
</template>
