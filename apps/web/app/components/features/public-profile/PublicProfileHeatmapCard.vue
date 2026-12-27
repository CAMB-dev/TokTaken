<script setup lang="ts">
import type { PublicProfileHeatmap } from '@toktaken/shared'
import { formatCompactTokens, formatExactNumber } from '~/lib/telemetry-format'

defineProps<{
  heatmap: PublicProfileHeatmap
}>()
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="过去一年活跃度热力图">
    <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
      <div class="flex items-center gap-2">
        <GoogleIcon name="calendar_month" :size="20" class="text-muted-foreground" />
        <h2 class="ds-title-m text-foreground">过去一年活跃节律</h2>
      </div>

      <div class="ds-micro flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
        <span>
          活跃 <strong class="ds-num font-medium text-foreground">{{ formatExactNumber(heatmap.summary.activeDays) }}</strong> 天
        </span>
        <span>
          最长连续 <strong class="ds-num font-medium text-foreground">{{ formatExactNumber(heatmap.summary.longestStreakDays) }}</strong> 天
        </span>
        <span>
          年度累计 <strong class="ds-num font-medium text-foreground">{{ formatCompactTokens(heatmap.summary.totalTokens) }}</strong> Token
        </span>
      </div>
    </div>

    <OverviewActivityHeatmapGrid :days="heatmap.days" :show-cost="false" />
  </section>
</template>
