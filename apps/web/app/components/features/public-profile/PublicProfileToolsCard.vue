<script setup lang="ts">
import type { PublicProfileDimensionItem } from '@toktaken/shared'
import { computed } from 'vue'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  harnesses: PublicProfileDimensionItem[]
}>()

const maxTokens = computed(() =>
  props.harnesses.reduce((max, item) => Math.max(max, item.totalTokens), 0)
)

function barWidthPercent(tokens: number): string {
  if (maxTokens.value <= 0 || tokens <= 0) return '0%'
  return `${Math.max(4, Math.min(100, (tokens / maxTokens.value) * 100))}%`
}
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="常用开发工具">
    <div class="mb-4 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <GoogleIcon name="terminal" :size="20" class="text-muted-foreground" />
        <h2 class="ds-title-m text-foreground">开发工具</h2>
      </div>
      <span v-if="harnesses.length > 0" class="ds-micro text-muted-foreground">
        Harness
      </span>
    </div>

    <div v-if="harnesses.length === 0" class="py-8 text-center">
      <p class="ds-caption text-muted-foreground">当前周期暂无工具记录</p>
    </div>

    <ul v-else class="space-y-3.5">
      <li v-for="item in harnesses" :key="item.key" class="space-y-1.5">
        <div class="flex items-baseline justify-between gap-3">
          <span class="min-w-0 truncate text-[14px] font-medium text-foreground" :title="item.label">
            {{ item.label }}
          </span>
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
            class="h-full rounded-full bg-chart-3 transition-[width] duration-300"
            :style="{ width: barWidthPercent(item.totalTokens) }"
          />
        </div>

        <p class="ds-micro text-muted-foreground">
          {{ formatExactNumber(item.turnCount) }} 轮 · {{ formatExactNumber(item.requestCount) }} 次请求
        </p>
      </li>
    </ul>
  </section>
</template>
