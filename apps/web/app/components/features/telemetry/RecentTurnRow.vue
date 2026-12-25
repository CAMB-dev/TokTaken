<script setup lang="ts">
import type { TelemetryRecentTurnItem } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatCompactTokens,
  formatDurationMs,
  formatExactNumber,
  formatShortDateTime,
  formatTurnStatus,
} from '~/lib/telemetry-format'

const props = defineProps<{ turn: TelemetryRecentTurnItem }>()

const status = computed(() => formatTurnStatus(props.turn.status))
const modelLabel = computed(() => {
  const { models } = props.turn
  if (models.length === 0) return '—'
  return models.length > 2 ? `${models.length} 个模型` : models.join('、')
})
const tokenCells = computed(() => [
  props.turn.inputTokens,
  props.turn.cacheReadTokens,
  props.turn.cacheWriteTokens,
  props.turn.outputTokens,
  props.turn.reasoningTokens,
])
</script>

<template>
  <tr>
    <td>
      <p class="ds-num">{{ formatShortDateTime(turn.endedAt) }}</p>
      <p class="ds-cell-sub" :title="turn.turnId">{{ turn.turnId.slice(0, 10) }}</p>
    </td>
    <td>
      <p class="ds-cell-main">
        {{ turn.harness }}
        <span v-if="turn.harnessVersion" class="ds-cell-sub font-normal">{{ turn.harnessVersion }}</span>
      </p>
      <p class="ds-cell-sub">{{ turn.projectKey || '—' }}</p>
    </td>
    <td class="max-w-[240px]">
      <p class="truncate" :title="turn.models.join('、')">{{ modelLabel }}</p>
      <p class="ds-cell-sub truncate">{{ turn.deviceName || turn.deviceId }}</p>
    </td>
    <td>
      <StatusBadge :tone="status.tone" :label="status.label" />
    </td>
    <td class="is-num">
      {{ formatExactNumber(turn.requestCount) }}
      <p v-if="turn.errorRequestCount > 0" class="ds-cell-sub">{{ turn.errorRequestCount }} 次失败</p>
    </td>
    <td class="is-num">{{ formatDurationMs(turn.durationMs) }}</td>
    <td class="is-num ds-cell-main" :title="formatExactNumber(turn.totalTokens)">
      {{ formatCompactTokens(turn.totalTokens) }}
    </td>
    <td v-for="(tokens, index) in tokenCells" :key="index" class="is-num text-muted-foreground">
      {{ formatCompactTokens(tokens) }}
    </td>
  </tr>
</template>
