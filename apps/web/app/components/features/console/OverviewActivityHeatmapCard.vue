<script setup lang="ts">
import { useOverviewHeatmapQuery } from '~/composables/queries/useOverviewHeatmapQuery'
import { formatExactNumber } from '~/lib/telemetry-format'

const props = defineProps<{
  scope: 'personal' | 'organization'
  organizationId?: number
}>()

const { heatmap, isInitialLoading, isLoadFailed, refetch } = useOverviewHeatmapQuery({
  scope: () => props.scope,
  organizationId: () => props.organizationId,
})
</script>

<template>
  <section class="ds-card ds-card--pad flex flex-col pt-[18px]" aria-label="过去一年活跃度">
    <header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon name="calendar_month" :size="20" /></span>
        <h2 class="ds-card__title">过去一年活跃度</h2>
      </div>

      <p v-if="heatmap" class="ds-caption ds-num text-(--md-sys-color-outline)">
        活跃 {{ formatExactNumber(heatmap.summary.activeDays) }} 天 · 最长连续
        {{ formatExactNumber(heatmap.summary.longestStreakDays) }} 天 · 当前连续
        {{ formatExactNumber(heatmap.summary.currentStreakDays) }} 天
      </p>
      <div v-else-if="isInitialLoading" class="ds-skeleton h-4 w-56" />
    </header>

    <div
      v-if="isInitialLoading"
      class="mt-4 space-y-2"
      aria-busy="true"
      aria-label="正在加载过去一年活跃度"
    >
      <div class="ds-skeleton h-4 w-full opacity-50" />
      <div class="ds-skeleton h-[136px] w-full rounded-[8px]" />
      <div class="flex justify-end">
        <div class="ds-skeleton h-3.5 w-28" />
      </div>
    </div>

    <div
      v-else-if="isLoadFailed"
      class="mt-4 flex min-h-[168px] flex-col items-center justify-center gap-2.5 text-center"
      role="alert"
    >
      <GoogleIcon name="cloud_off" :size="24" class="text-muted-foreground" />
      <p class="ds-caption">无法加载过去一年活跃度</p>
      <button type="button" class="ds-btn ds-btn--tonal ds-btn--sm" @click="refetch()">
        重试
      </button>
    </div>

    <OverviewActivityHeatmapGrid v-else-if="heatmap" :days="heatmap.days" />
  </section>
</template>
