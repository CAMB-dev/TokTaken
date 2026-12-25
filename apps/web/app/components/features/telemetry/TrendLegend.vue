<script setup lang="ts">
import type { TrendMetric } from '~/lib/telemetry-chart'
import { TREND_SERIES } from '~/lib/telemetry-chart'

defineProps<{ metric: TrendMetric }>()
</script>

<template>
  <!-- 单序列时标题已说明指标，不需要图例；保留高度避免切换时跳动 -->
  <div class="ds-legend min-h-4">
    <template v-if="TREND_SERIES[metric].length > 1">
      <span v-for="item in TREND_SERIES[metric]" :key="item.label" class="ds-legend__item">
        <span
          :class="['ds-legend__key', metric === 'tokens' && 'ds-legend__key--box']"
          :style="{ background: item.color }"
        />
        {{ item.label }}
      </span>
    </template>
  </div>
</template>
