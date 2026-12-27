<script setup lang="ts">
import type { PublicProfileDimensionItem } from '@toktaken/shared'
import { computed } from 'vue'
import { formatCompactTokens, formatExactNumber, formatPercent } from '~/lib/telemetry-format'

const props = defineProps<{
  models: PublicProfileDimensionItem[]
}>()

const maxTokens = computed(() =>
  props.models.reduce((max, item) => Math.max(max, item.totalTokens), 0)
)

function barWidthPercent(tokens: number): string {
  if (maxTokens.value <= 0 || tokens <= 0) return '0%'
  return `${Math.max(4, Math.min(100, (tokens / maxTokens.value) * 100))}%`
}
</script>

<template>
  <section class="rounded-[20px] bg-card p-5 sm:p-6" aria-label="常用模型">
    <div class="mb-4 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <GoogleIcon name="neurology" :size="20" class="text-muted-foreground" />
        <h2 class="ds-title-m text-foreground">常用模型</h2>
      </div>
      <span v-if="models.length > 0" class="ds-micro text-muted-foreground">
        按 Token 排序
      </span>
    </div>

    <div v-if="models.length === 0" class="py-10 text-center">
      <p class="ds-caption text-muted-foreground">当前周期暂无模型记录</p>
    </div>

    <ul v-else class="space-y-4">
      <li v-for="item in models" :key="item.key" class="space-y-1.5">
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
            class="h-full rounded-full bg-primary transition-[width] duration-300"
            :style="{ width: barWidthPercent(item.totalTokens) }"
          />
        </div>

        <div class="ds-micro flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted-foreground">
          <span>{{ formatExactNumber(item.turnCount) }} 轮</span>
          <span>缓存命中 {{ formatPercent(item.cacheHitRate) }}</span>
        </div>
      </li>
    </ul>
  </section>
</template>
