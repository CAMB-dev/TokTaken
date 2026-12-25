<script setup lang="ts">
import type { TelemetryBreakdownItem } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'

const props = withDefaults(
  defineProps<{
    items: TelemetryBreakdownItem[]
    selectedKey?: string
    interactive?: boolean
    /** 占比的分母；列表被截断时传入总量，缺省为各项之和 */
    totalTokens?: number
    labelFormatter?: (item: TelemetryBreakdownItem) => string
  }>(),
  {
    selectedKey: undefined,
    interactive: true,
    totalTokens: undefined,
    labelFormatter: undefined,
  }
)

const emit = defineEmits<{
  select: [key: string]
}>()

const denominator = computed(() =>
  Math.max(props.totalTokens ?? props.items.reduce((sum, item) => sum + item.totalTokens, 0), 1)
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
  <ul v-if="items.length > 0" class="-mx-3 -my-2">
    <li v-for="item in items" :key="item.key">
      <component
        :is="interactive ? 'button' : 'div'"
        :type="interactive ? 'button' : undefined"
        :aria-pressed="interactive ? selectedKey === item.key : undefined"
        :class="[
          'block w-full rounded-[8px] px-3 py-2 text-left',
          interactive && 'ds-state cursor-pointer',
          selectedKey === item.key && 'bg-secondary text-secondary-foreground',
        ]"
        @click="interactive && emit('select', item.key)"
      >
        <span class="flex items-baseline justify-between gap-3">
          <span class="ds-title-s truncate" :title="resolveLabel(item)">{{ resolveLabel(item) }}</span>
          <span class="ds-num shrink-0" :title="formatExactNumber(item.totalTokens)">
            {{ formatCompactTokens(item.totalTokens) }}
            <span class="ml-1 text-muted-foreground">
              {{ formatPercent(item.totalTokens / denominator) }}
            </span>
          </span>
        </span>
        <ProgressMeter
          class="my-1.5"
          :value="item.totalTokens / denominator"
          :label="`${resolveLabel(item)}占比`"
        />
        <span class="ds-micro ds-num block truncate">
          {{ formatExactNumber(item.requestCount) }} 次请求 · 命中率 {{ formatPercent(cacheHitFor(item)) }} · 延迟
          {{ formatDurationMs(item.avgLatencyMs) }}
        </span>
      </component>
    </li>
  </ul>
  <EmptyState v-else icon="bar_chart" title="没有数据" />
</template>
