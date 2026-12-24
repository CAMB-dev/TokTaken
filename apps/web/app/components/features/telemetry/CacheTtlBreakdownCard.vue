<script setup lang="ts">
import type { PersonalAnalyticsSummary } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
  sortCacheWriteTtlEntries,
} from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PersonalAnalyticsSummary
}>()

const compositionItems = computed(() => {
  const total = Math.max(props.summary.totalTokens, 1)
  return [
    {
      key: 'cacheRead',
      label: '缓存读取',
      tokens: props.summary.cacheReadTokens,
      share: props.summary.cacheReadTokens / total,
      barClass: 'bg-chart-2',
    },
    {
      key: 'input',
      label: '未命中输入',
      tokens: props.summary.inputTokens,
      share: props.summary.inputTokens / total,
      barClass: 'bg-chart-1',
    },
    {
      key: 'cacheWrite',
      label: '缓存写入',
      tokens: props.summary.cacheWriteTokens,
      share: props.summary.cacheWriteTokens / total,
      barClass: 'bg-chart-4',
    },
    {
      key: 'output',
      label: '输出 Token',
      tokens: props.summary.outputTokens,
      share: props.summary.outputTokens / total,
      barClass: 'bg-chart-3',
    },
  ]
})

const ttlEntries = computed(() =>
  sortCacheWriteTtlEntries(props.summary.cacheWriteByTtl, props.summary.cacheWriteTokens)
)
</script>

<template>
  <SectionPanel
    title="缓存与 Token 构成"
    description="拆解未命中输入、缓存读取、按 TTL 划分的缓存写入与输出占比。"
  >
    <div class="space-y-5">
      <div class="space-y-2.5">
        <div class="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
          <div
            v-for="item in compositionItems"
            :key="item.key"
            :class="item.barClass"
            :style="{ width: `${Math.max(item.tokens > 0 ? 1.5 : 0, item.share * 100)}%` }"
            :title="`${item.label}: ${formatExactNumber(item.tokens)}`"
          />
        </div>

        <div class="grid grid-cols-2 gap-2.5">
          <div
            v-for="item in compositionItems"
            :key="item.key"
            class="rounded-2xl border border-border/70 bg-background/60 px-3 py-2.5"
          >
            <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span class="size-2 rounded-full" :class="item.barClass" />
              <span>{{ item.label }}</span>
            </div>
            <div class="mt-1 flex items-baseline justify-between gap-2 tabular-nums">
              <span class="font-mono text-sm font-medium text-foreground">
                {{ formatCompactTokens(item.tokens) }}
              </span>
              <span class="text-[11px] text-muted-foreground">
                {{ formatPercent(item.share) }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="space-y-2.5 border-t border-border/70 pt-4">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-foreground">缓存写入 TTL 档位</span>
          <span class="font-mono text-muted-foreground tabular-nums">
            共 {{ formatCompactTokens(summary.cacheWriteTokens) }}
          </span>
        </div>

        <div v-if="ttlEntries.length > 0" class="space-y-2.5">
          <div v-for="tier in ttlEntries" :key="tier.key" class="space-y-1">
            <div class="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span class="truncate text-foreground">{{ tier.label }}</span>
              <span class="shrink-0 font-mono text-muted-foreground">
                {{ formatCompactTokens(tier.tokens) }} · {{ formatPercent(tier.share) }}
              </span>
            </div>
            <div class="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                class="h-full rounded-full bg-chart-4 transition-all"
                :style="{ width: `${Math.max(4, tier.share * 100)}%` }"
              />
            </div>
          </div>
        </div>

        <p
          v-else
          class="rounded-2xl bg-background/60 px-3.5 py-3 text-xs text-muted-foreground"
        >
          当前时间窗口内暂无按 TTL 上报的缓存写入记录。
        </p>
      </div>
    </div>
  </SectionPanel>
</template>
