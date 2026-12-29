<script setup lang="ts">
import type { PublicProfileHeatmap } from '@toktaken/shared'
import { formatCompactTokens, formatExactNumber } from '~/lib/telemetry-format'

defineProps<{
  heatmap: PublicProfileHeatmap
}>()
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="过去一年活跃度热力图">
    <header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
      <div class="flex items-center gap-2">
        <GoogleIcon name="calendar_month" :size="20" class="text-muted-foreground" />
        <h2 class="ds-title-m text-foreground">过去一年活跃节律</h2>
      </div>

      <dl
        class="ds-micro inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-(--md-sys-color-surface-container) px-3.5 py-1.5 text-muted-foreground sm:rounded-full"
        aria-label="过去一年活跃摘要"
      >
        <div class="inline-flex items-center gap-1.5">
          <dt>活跃</dt>
          <dd class="ds-num font-medium text-foreground">
            {{ formatExactNumber(heatmap.summary.activeDays) }} 天
          </dd>
        </div>

        <span
          class="hidden h-3 w-px bg-(--md-sys-color-outline-variant)/60 sm:inline-block"
          aria-hidden="true"
        />

        <div class="inline-flex items-center gap-1.5">
          <dt>最长连续</dt>
          <dd class="ds-num font-medium text-foreground">
            {{ formatExactNumber(heatmap.summary.longestStreakDays) }} 天
          </dd>
        </div>

        <span
          class="hidden h-3 w-px bg-(--md-sys-color-outline-variant)/60 sm:inline-block"
          aria-hidden="true"
        />

        <div class="inline-flex items-center gap-1.5">
          <dt>年度累计</dt>
          <dd class="ds-num font-medium text-foreground">
            {{ formatCompactTokens(heatmap.summary.totalTokens) }} Token
          </dd>
        </div>
      </dl>
    </header>

    <OverviewActivityHeatmapGrid :days="heatmap.days" :show-cost="false" />
  </section>
</template>
