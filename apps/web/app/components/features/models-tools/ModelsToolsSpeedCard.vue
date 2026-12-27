<script setup lang="ts">
import type { PersonalModelsToolsSummary } from '@toktaken/shared'
import { computed } from 'vue'
import { formatCompactTokens, formatDurationMs } from '~/lib/telemetry-format'

const props = defineProps<{
  summary: PersonalModelsToolsSummary
}>()

const speedFigure = computed<{ value: string; unit?: string }>(() => {
  const tps = props.summary.outputTokensPerSec
  if (tps === null || !Number.isFinite(tps) || tps <= 0) {
    return { value: '—' }
  }
  if (tps < 0.1) return { value: '<0.1', unit: 'tok/s' }
  if (tps >= 1000) return { value: formatCompactTokens(tps), unit: 'tok/s' }
  return { value: tps >= 100 ? String(Math.round(tps)) : tps.toFixed(1), unit: 'tok/s' }
})
</script>

<template>
  <OverviewStatCard title="模型速度与耗时" icon="speed">
    <template #action>
      <InfoPopover side="bottom" align="end" content-class="ds-info-popover--wide">
        <button
          type="button"
          class="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-(--md-sys-color-surface-container-high) hover:text-foreground"
          aria-label="查看模型速度与轮均耗时计算口径"
          title="计算口径说明"
        >
          <GoogleIcon name="info" :size="18" />
        </button>
        <template #content>
          <div class="space-y-1.5 text-xs leading-5">
            <p class="font-medium text-foreground">速度与耗时统计口径</p>
            <p class="text-muted-foreground">
              模型速度按有效耗时请求（duration &gt; 0 且含输出）的「总输出 Token ÷ 总耗时」加权计算，包含思考 Token。
            </p>
            <p class="text-muted-foreground">
              轮均耗时自动排除无可靠耗时的历史回溯轮次，并对单轮按 30 分钟封顶以消除休眠离群值。
            </p>
          </div>
        </template>
      </InfoPopover>
    </template>

    <div class="mt-3 grid grid-cols-2 gap-3">
      <div class="min-w-0">
        <p class="ds-num text-[24px] leading-8 font-normal whitespace-nowrap text-foreground">
          {{ speedFigure.value
          }}<span
            v-if="speedFigure.unit"
            class="ml-1 text-[11px] leading-4 text-muted-foreground"
          >
            {{ speedFigure.unit }}
          </span>
        </p>
        <p class="ds-micro mt-1 text-muted-foreground">输出速度</p>
      </div>
      <div class="min-w-0">
        <p class="ds-num text-[24px] leading-8 font-normal whitespace-nowrap text-foreground">
          {{ formatDurationMs(summary.avgTurnDurationMs) }}
        </p>
        <p class="ds-micro mt-1 text-muted-foreground">轮均耗时</p>
      </div>
    </div>

    <template #footer>
      <div class="ds-micro ds-num flex items-center justify-between gap-2 border-t pt-3">
        <span class="text-muted-foreground">
          请求均耗 {{ formatDurationMs(summary.avgLatencyMs) }}
        </span>
        <span class="text-muted-foreground">
          TTFT {{ formatDurationMs(summary.avgTtftMs) }}
        </span>
      </div>
    </template>
  </OverviewStatCard>
</template>
