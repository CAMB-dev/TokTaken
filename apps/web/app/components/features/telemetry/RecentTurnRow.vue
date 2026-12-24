<script setup lang="ts">
import type { TelemetryRecentTurnItem } from '@toktaken/shared'
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatShortDateTime,
  formatTurnStatus,
} from '~/lib/telemetry-format'
import { cn } from '~/lib/utils'

const props = defineProps<{
  turn: TelemetryRecentTurnItem
}>()

const statusMeta = computed(() => formatTurnStatus(props.turn.status))

const statusBadgeClass = computed(() => {
  if (statusMeta.value.tone === 'error') {
    return 'border-destructive/30 bg-destructive/10 text-destructive'
  }
  if (statusMeta.value.tone === 'warn') {
    return 'border-nav-amber-foreground/20 bg-nav-amber/50 text-nav-amber-foreground'
  }
  return 'border-nav-emerald-foreground/20 bg-nav-emerald/45 text-nav-emerald-foreground'
})

const visibleModels = computed(() => props.turn.models.slice(0, 2))
const extraModelsCount = computed(() => Math.max(0, props.turn.models.length - 2))
</script>

<template>
  <tr class="border-b border-border/60 transition-colors last:border-b-0 hover:bg-background/60">
    <td class="py-3 pr-3 align-top whitespace-nowrap">
      <div class="font-mono text-xs text-foreground tabular-nums">
        {{ formatShortDateTime(turn.endedAt) }}
      </div>
      <div class="mt-0.5 font-mono text-[11px] text-muted-foreground">
        {{ turn.turnId.slice(0, 10) }}
      </div>
    </td>

    <td class="px-3 py-3 align-top">
      <div class="flex items-center gap-1.5 text-sm font-medium text-foreground">
        <span class="truncate">{{ turn.harness }}</span>
        <span v-if="turn.harnessVersion" class="font-mono text-[11px] font-normal text-muted-foreground">
          {{ turn.harnessVersion }}
        </span>
      </div>
      <div class="mt-0.5 truncate text-xs text-muted-foreground">
        {{ turn.projectKey || '未标记项目' }}
      </div>
    </td>

    <td class="px-3 py-3 align-top">
      <div class="truncate text-xs font-medium text-foreground">
        {{ turn.deviceName || turn.deviceId }}
      </div>
      <div class="mt-1 flex flex-wrap items-center gap-1">
        <Badge
          v-for="model in visibleModels"
          :key="model"
          variant="secondary"
          class="max-w-[160px] truncate rounded-full px-2 py-0 text-[10px] font-normal"
        >
          {{ model }}
        </Badge>
        <span v-if="extraModelsCount > 0" class="text-[11px] text-muted-foreground tabular-nums">
          +{{ extraModelsCount }}
        </span>
      </div>
    </td>

    <td class="px-3 py-3 text-right align-top whitespace-nowrap tabular-nums">
      <div class="font-mono text-xs font-medium text-foreground">
        {{ formatExactNumber(turn.requestCount) }} 次
      </div>
      <div class="mt-0.5 font-mono text-[11px] text-muted-foreground">
        {{ formatDurationMs(turn.durationMs) }}
      </div>
    </td>

    <td class="px-3 py-3 text-right align-top whitespace-nowrap tabular-nums">
      <div
        class="font-mono text-xs font-medium text-foreground"
        :title="`总计 ${formatExactNumber(turn.totalTokens)} tokens`"
      >
        {{ formatCompactTokens(turn.totalTokens) }}
      </div>
      <div class="mt-0.5 flex flex-wrap justify-end gap-x-2 font-mono text-[11px] text-muted-foreground">
        <span title="未命中输入">入 {{ formatCompactTokens(turn.inputTokens) }}</span>
        <span title="缓存读取" class="text-chart-2">读 {{ formatCompactTokens(turn.cacheReadTokens) }}</span>
        <span v-if="turn.cacheWriteTokens > 0" title="缓存写入" class="text-chart-4">
          写 {{ formatCompactTokens(turn.cacheWriteTokens) }}
        </span>
        <span title="输出 Token">出 {{ formatCompactTokens(turn.outputTokens) }}</span>
        <span v-if="turn.reasoningTokens > 0" title="其中推理 Token" class="text-chart-5">
          推 {{ formatCompactTokens(turn.reasoningTokens) }}
        </span>
      </div>
    </td>

    <td class="py-3 pl-3 text-right align-top whitespace-nowrap">
      <span
        :class="
          cn(
            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
            statusBadgeClass
          )
        "
      >
        {{ statusMeta.label }}
      </span>
      <div
        v-if="turn.errorRequestCount > 0"
        class="mt-1 font-mono text-[10px] text-destructive tabular-nums"
      >
        {{ turn.errorRequestCount }} 异常
      </div>
    </td>
  </tr>
</template>
