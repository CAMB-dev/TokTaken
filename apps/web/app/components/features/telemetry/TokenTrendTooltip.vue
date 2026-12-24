<script setup lang="ts">
import type { TelemetryTimeSeriesPoint, TimeBucketInterval } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatBucketTick,
  formatDurationMs,
  formatExactNumber,
  formatShortDateTime,
} from '~/lib/telemetry-format'

const props = defineProps<{
  point: TelemetryTimeSeriesPoint
  bucket: TimeBucketInterval
  mode: 'tokens' | 'requests'
  anchorPercent: number
}>()

const alignStyle = computed(() => {
  if (props.anchorPercent < 25) return { left: '12px' }
  if (props.anchorPercent > 75) return { right: '12px' }
  return { left: `${props.anchorPercent}%`, transform: 'translateX(-50%)' }
})

const headingTime = computed(() =>
  props.bucket === '1d'
    ? formatBucketTick(props.point.bucketStart, props.bucket)
    : formatShortDateTime(props.point.bucketStart)
)

const requestCount = computed(() => props.point.requestCount ?? props.point.eventCount)
</script>

<template>
  <div
    class="pointer-events-none absolute top-2 z-20 w-56 rounded-2xl border border-border/80 bg-popover/95 p-3 text-xs shadow-md backdrop-blur-sm"
    :style="alignStyle"
  >
    <div class="mb-2 flex items-center justify-between border-b border-border/60 pb-1.5">
      <span class="font-medium text-foreground tabular-nums">{{ headingTime }}</span>
      <span class="font-mono text-[11px] text-muted-foreground tabular-nums">
        {{ formatExactNumber(point.totalTokens) }} tok
      </span>
    </div>

    <div v-if="mode === 'tokens'" class="space-y-1.5 tabular-nums">
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-1" />未命中输入
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatExactNumber(point.inputTokens) }}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-2" />缓存读取
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatExactNumber(point.cacheReadTokens) }}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-4" />缓存写入
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatExactNumber(point.cacheWriteTokens) }}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-3" />输出 Token
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatExactNumber(point.outputTokens) }}</span>
      </div>
      <div
        v-if="point.reasoningTokens > 0"
        class="flex items-center justify-between border-t border-border/50 pt-1"
      >
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-5" />其中推理
        </span>
        <span class="font-mono text-foreground">{{ formatExactNumber(point.reasoningTokens) }}</span>
      </div>
    </div>

    <div v-else class="space-y-1.5 tabular-nums">
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-1" />请求次数
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatExactNumber(requestCount) }}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-4" />平均延迟
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatDurationMs(point.avgLatencyMs) }}</span>
      </div>
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1.5 text-muted-foreground">
          <span class="size-2 rounded-full bg-chart-5" />平均 TTFT
        </span>
        <span class="font-mono font-medium text-foreground">{{ formatDurationMs(point.avgTtftMs) }}</span>
      </div>
      <div v-if="point.errorCount > 0" class="flex items-center justify-between text-destructive">
        <span>错误请求</span>
        <span class="font-mono font-medium">{{ formatExactNumber(point.errorCount) }}</span>
      </div>
    </div>
  </div>
</template>
