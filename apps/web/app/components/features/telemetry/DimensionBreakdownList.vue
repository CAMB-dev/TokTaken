<script setup lang="ts">
import type { TelemetryBreakdownItem } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    items: TelemetryBreakdownItem[]
    selectedKey?: string
    interactive?: boolean
    barToneClass?: string
    labelFormatter?: (item: TelemetryBreakdownItem) => string
    emptyText?: string
  }>(),
  {
    selectedKey: undefined,
    interactive: true,
    barToneClass: 'bg-chart-1',
    labelFormatter: undefined,
    emptyText: '当前窗口暂无分布数据',
  }
)

const emit = defineEmits<{
  select: [key: string]
}>()

const totalTokensSum = computed(() =>
  Math.max(
    props.items.reduce((sum, item) => sum + item.totalTokens, 0),
    1
  )
)

const maxItemTokens = computed(() =>
  Math.max(...props.items.map((item) => item.totalTokens), 1)
)

function resolveLabel(item: TelemetryBreakdownItem): string {
  if (props.labelFormatter) return props.labelFormatter(item)
  return item.label || item.key
}

function cacheHitFor(item: TelemetryBreakdownItem): number {
  const denom = item.inputTokens + item.cacheReadTokens
  return denom > 0 ? item.cacheReadTokens / denom : 0
}
</script>

<template>
  <div v-if="items.length > 0" class="space-y-2.5">
    <component
      :is="interactive ? 'button' : 'div'"
      v-for="item in items"
      :key="item.key"
      :type="interactive ? 'button' : undefined"
      :class="
        cn(
          'block w-full rounded-2xl border px-3.5 py-2.5 text-left transition-colors',
          selectedKey === item.key
            ? 'border-primary/45 bg-sidebar-accent/45'
            : 'border-border/70 bg-background/60',
          interactive && 'cursor-pointer hover:border-primary/35 hover:bg-secondary/60'
        )
      "
      @click="interactive && emit('select', item.key)"
    >
      <div class="flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2">
          <span class="truncate text-sm font-medium text-foreground">
            {{ resolveLabel(item) }}
          </span>
          <GoogleIcon
            v-if="selectedKey === item.key"
            name="check_circle"
            :filled="true"
            :size="16"
            class="shrink-0 text-primary"
          />
        </div>
        <div class="flex shrink-0 items-baseline gap-2 tabular-nums">
          <span
            class="font-mono text-sm font-medium text-foreground"
            :title="`${formatExactNumber(item.totalTokens)} tokens`"
          >
            {{ formatCompactTokens(item.totalTokens) }}
          </span>
          <span class="text-xs text-muted-foreground">
            {{ formatPercent(item.totalTokens / totalTokensSum) }}
          </span>
        </div>
      </div>

      <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          :class="cn('h-full rounded-full transition-all', barToneClass)"
          :style="{ width: `${Math.max(2.5, (item.totalTokens / maxItemTokens) * 100)}%` }"
        />
      </div>

      <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
        <span>{{ formatExactNumber(item.requestCount) }} 次请求</span>
        <span>命中 {{ formatPercent(cacheHitFor(item)) }}</span>
        <span v-if="item.avgLatencyMs !== null">延迟 {{ formatDurationMs(item.avgLatencyMs) }}</span>
      </div>
    </component>
  </div>

  <div
    v-else
    class="flex h-40 items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/50 text-xs text-muted-foreground"
  >
    {{ emptyText }}
  </div>
</template>
