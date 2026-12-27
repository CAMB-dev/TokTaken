<script setup lang="ts">
import type { PublicProfileReasoningEffortItem, PublicProfileSummary } from '@toktaken/shared'
import { reasoningEffortBarClass } from '~/lib/models-tools'
import {
  formatCompactTokens,
  formatDurationMs,
  formatPercent,
  formatReasoningEffortLabel,
} from '~/lib/telemetry-format'

defineProps<{
  summary: PublicProfileSummary
  efforts: PublicProfileReasoningEffortItem[]
}>()

function effortCodeSuffix(key: string): string | null {
  const normalized = key.trim().toLowerCase()
  if (!normalized || normalized === 'none') return null
  return normalized
}

function barWidthPercent(share: number): string {
  if (!Number.isFinite(share) || share <= 0) return '0%'
  return `${Math.max(3, Math.min(100, share * 100))}%`
}
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="推理强度分布">
    <div class="flex items-center gap-2">
      <GoogleIcon name="tune" :size="20" class="text-muted-foreground" />
      <h2 class="ds-title-m text-foreground">推理强度</h2>
    </div>

    <div class="mt-3.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div class="flex items-baseline gap-2">
        <span class="ds-num text-[32px] font-normal leading-none text-foreground">
          {{ summary.outputTokens > 0 ? formatPercent(summary.reasoningShare) : '—' }}
        </span>
        <span class="ds-micro text-muted-foreground">思考 Token 占比</span>
      </div>

      <div class="ds-micro ds-num space-y-0.5 text-right text-muted-foreground">
        <p>总输出 {{ formatCompactTokens(summary.outputTokens) }}</p>
        <p>思考 {{ formatCompactTokens(summary.reasoningTokens) }}</p>
      </div>
    </div>

    <div v-if="efforts.length === 0" class="mt-5 py-4 text-center">
      <p class="ds-caption text-muted-foreground">当前周期暂无推理强度记录</p>
    </div>

    <ul v-else class="mt-6 space-y-4">
      <li v-for="item in efforts" :key="item.key" class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-3">
          <div class="flex min-w-0 items-center gap-2">
            <span
              class="size-2 shrink-0 rounded-full"
              :class="reasoningEffortBarClass(item.key)"
              aria-hidden="true"
            />
            <span class="truncate text-[14px] font-medium text-foreground">
              {{ formatReasoningEffortLabel(item.key) }}
            </span>
            <span v-if="effortCodeSuffix(item.key)" class="ds-micro text-muted-foreground">
              {{ effortCodeSuffix(item.key) }}
            </span>
          </div>

          <div class="ds-num flex shrink-0 items-baseline gap-2.5">
            <span class="text-[14px] font-medium text-foreground">
              {{ formatCompactTokens(item.totalTokens) }}
            </span>
            <span class="ds-micro w-11 text-right text-muted-foreground">
              {{ formatPercent(item.tokenShare) }}
            </span>
          </div>
        </div>

        <div class="h-1.5 w-full overflow-hidden rounded-full bg-(--md-sys-color-primary-container)/65">
          <div
            class="h-full rounded-full bg-primary transition-[width] duration-300"
            :style="{ width: barWidthPercent(item.tokenShare) }"
          />
        </div>

        <div class="ds-micro flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground">
          <span>思考 {{ formatPercent(item.reasoningShare) }}</span>
          <span v-if="item.avgTurnDurationMs !== null">
            轮均 {{ formatDurationMs(item.avgTurnDurationMs) }}
          </span>
        </div>
      </li>
    </ul>
  </section>
</template>
