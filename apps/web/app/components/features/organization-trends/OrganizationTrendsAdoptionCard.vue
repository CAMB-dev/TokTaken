<script setup lang="ts">
import type {
  OrganizationTrendsSummary,
  OrganizationTrendsWeeklyPoint,
} from '@toktaken/shared'
import type { MetricTabItem } from '~/components/common/MetricTabsCard.vue'
import type { OrganizationTrendsAdoptionTab } from '~/lib/organization-trends-charts'
import { computed, ref } from 'vue'
import { ORG_TRENDS_LINE_PLOT_HEIGHT } from '~/lib/organization-trends-charts'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatExactNumber,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: OrganizationTrendsSummary
  points: OrganizationTrendsWeeklyPoint[]
  isFetching?: boolean
}>()

const activeTab = ref<OrganizationTrendsAdoptionTab>('activeMembers')

const latest = computed<OrganizationTrendsWeeklyPoint | null>(
  () => props.points[props.points.length - 1] ?? null
)

const tabs = computed<MetricTabItem[]>(() => {
  const cur = latest.value
  const latestMembers = cur?.activeMemberCount ?? props.summary.latestWeekActiveMemberCount
  const perCapitaTokens = cur?.perCapitaTokens ?? 0
  const perCapitaDurationMs = cur?.perCapitaAgentDurationMs ?? null

  return [
    {
      key: 'activeMembers',
      label: '活跃成员数',
      value: formatExactNumber(latestMembers),
      unit: '人',
      valueTitle: `组织共 ${formatExactNumber(props.summary.memberCount)} 人 · 年度活跃 ${formatExactNumber(props.summary.annualActiveMemberCount)} 人`,
      subText: `52 周峰值 ${formatExactNumber(props.summary.peakWeekActiveMemberCount)} 人`,
    },
    {
      key: 'perCapitaTokens',
      label: '人均周 Token',
      value: formatCompactTokens(perCapitaTokens),
      valueTitle: `${formatExactNumber(perCapitaTokens)} Token / 活跃成员`,
      subText: '按当周活跃成员折算',
    },
    {
      key: 'perCapitaDuration',
      label: '人均运行时长',
      value: formatAgentDurationMs(perCapitaDurationMs),
      valueTitle:
        cur && cur.activeTurnDurationMemberCount > 0
          ? `近 7 日总有效时长 ${formatAgentDurationMs(cur.totalTurnDurationMs)} · 计入 ${formatExactNumber(cur.activeTurnDurationMemberCount)} 人`
          : undefined,
      subText: '单轮 30 分钟封顶',
    },
  ]
})

const footerCaption = computed(() => {
  if (activeTab.value === 'perCapitaTokens') {
    return '每周按当周总 Token 除以当周活跃成员数计算'
  }
  if (activeTab.value === 'perCapitaDuration') {
    return '仅计入含可靠耗时的对话轮次（单轮上限 30 分钟），无有效耗时周留白'
  }
  return `每点汇总 7 日去重活跃成员 · 组织当前共 ${formatExactNumber(props.summary.memberCount)} 人`
})
</script>

<template>
  <MetricTabsCard v-model="activeTab" :tabs="tabs" aria-label="团队活跃与人均投入趋势">
    <OrganizationTrendsLinePlot
      :points="points"
      :mode="activeTab"
      :member-count="summary.memberCount"
      :height="ORG_TRENDS_LINE_PLOT_HEIGHT"
      aria-label="团队活跃与人均投入 52 周趋势图，用左右方向键查看各 7 日窗口"
      :class="isFetching ? 'opacity-75 transition-opacity duration-150' : 'transition-opacity duration-150'"
    />

    <template #footer>
      <p class="ds-micro text-muted-foreground">{{ footerCaption }}</p>
    </template>
  </MetricTabsCard>
</template>
