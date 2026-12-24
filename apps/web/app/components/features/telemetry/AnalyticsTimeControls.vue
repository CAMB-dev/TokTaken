<script setup lang="ts">
import type { TelemetryRangePreset } from '@toktaken/shared'
import type { AnalyticsBucketOption } from '~/lib/telemetry-format'
import { cn } from '~/lib/utils'

defineProps<{
  range: TelemetryRangePreset
  bucket: AnalyticsBucketOption
}>()

const emit = defineEmits<{
  'update:range': [value: TelemetryRangePreset]
  'update:bucket': [value: AnalyticsBucketOption]
}>()

const rangeOptions: Array<{ value: TelemetryRangePreset; label: string }> = [
  { value: '24h', label: '24 小时' },
  { value: '7d', label: '7 天' },
  { value: '30d', label: '30 天' },
]

const bucketOptions: Array<{ value: AnalyticsBucketOption; label: string }> = [
  { value: '1h', label: '1h' },
  { value: '6h', label: '6h' },
  { value: '1d', label: '1d' },
]
</script>

<template>
  <div class="flex flex-wrap items-center gap-2.5">
    <div
      class="inline-flex items-center rounded-full bg-secondary/75 p-1"
      role="group"
      aria-label="时间范围"
    >
      <button
        v-for="item in rangeOptions"
        :key="item.value"
        type="button"
        :class="
          cn(
            'cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
            range === item.value
              ? 'bg-card text-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground'
          )
        "
        @click="emit('update:range', item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <div
      class="inline-flex items-center rounded-full bg-secondary/75 p-1"
      role="group"
      aria-label="聚合粒度"
    >
      <button
        v-for="item in bucketOptions"
        :key="item.value"
        type="button"
        :class="
          cn(
            'cursor-pointer rounded-full px-3 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors',
            bucket === item.value
              ? 'bg-card text-foreground shadow-2xs'
              : 'text-muted-foreground hover:text-foreground'
          )
        "
        @click="emit('update:bucket', item.value)"
      >
        {{ item.label }}
      </button>
    </div>
  </div>
</template>
