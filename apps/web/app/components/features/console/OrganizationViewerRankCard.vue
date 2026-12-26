<script setup lang="ts">
import type { OrganizationOverviewViewerRanking, OverviewRankingSortBy } from '@toktaken/shared'
import { computed, ref } from 'vue'
import {
  formatCompactTokens,
  formatExactNumber,
  formatExactUsd,
  formatUsd,
} from '~/lib/telemetry-format'

const props = defineProps<{
  viewerRanking: OrganizationOverviewViewerRanking
  memberCount: number
}>()

const RANK_OPTIONS: ReadonlyArray<{
  value: OverviewRankingSortBy
  label: string
  ariaLabel: string
}> = [
  { value: 'tokens', label: 'Token', ariaLabel: '按 Token 排名' },
  { value: 'cost', label: '价值', ariaLabel: '按预估价值排名' },
]

const rankBy = ref<OverviewRankingSortBy>('tokens')

const activeRanking = computed(() =>
  rankBy.value === 'cost' ? props.viewerRanking.byCost : props.viewerRanking.byTokens
)

const rankingTooltip = computed(
  () =>
    `今日活跃 ${formatExactNumber(activeRanking.value.activeMemberCount)} 人（组织共 ${formatExactNumber(props.memberCount)} 人）`
)
</script>

<template>
  <OverviewStatCard title="个人排名" icon="leaderboard">
    <template #action>
      <div
        class="inline-flex items-center rounded-full bg-(--md-sys-color-surface-container) p-0.5"
        role="group"
        aria-label="个人排名口径切换"
      >
        <button
          v-for="option in RANK_OPTIONS"
          :key="option.value"
          type="button"
          :aria-pressed="rankBy === option.value"
          :aria-label="option.ariaLabel"
          :title="option.ariaLabel"
          :class="[
            'h-7 cursor-pointer rounded-full px-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            rankBy === option.value
              ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="rankBy = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </template>

    <p class="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1" :title="rankingTooltip">
      <span class="ds-figure">
        {{ activeRanking.rank !== null ? formatExactNumber(activeRanking.rank) : '—' }}
      </span>
      <span class="text-xl font-normal text-muted-foreground/50" aria-hidden="true">/</span>
      <span class="ds-num text-[22px] leading-7 font-normal text-muted-foreground">
        {{ formatExactNumber(activeRanking.activeMemberCount) }}<span class="ds-unit">人</span>
      </span>
    </p>

    <p class="ds-micro mt-1.5 text-muted-foreground">
      <template v-if="activeRanking.rank !== null">
        <span>{{ rankBy === 'cost' ? '我的预估价值' : '我的今日用量' }} </span>
        <span
          class="ds-num font-medium text-foreground"
          :title="
            rankBy === 'cost'
              ? formatExactUsd(activeRanking.value)
              : formatExactNumber(activeRanking.value)
          "
        >
          {{
            rankBy === 'cost'
              ? formatUsd(activeRanking.value)
              : formatCompactTokens(activeRanking.value)
          }}
        </span>
      </template>
      <template v-else-if="activeRanking.activeMemberCount > 0">今日暂无你的用量记录</template>
      <template v-else>今日暂无活跃成员</template>
    </p>
  </OverviewStatCard>
</template>
