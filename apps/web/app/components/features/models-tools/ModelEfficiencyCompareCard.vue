<script setup lang="ts">
import type { PersonalModelEfficiencyItem } from '@toktaken/shared'
import type { ModelCompareMetric } from '~/lib/models-tools'
import { computed, ref } from 'vue'
import {
  buildModelCompareRows,
  formatReasoningEffortChip,
  MODEL_COMPARE_METRIC_OPTIONS,
  reasoningEffortTagClass,
} from '~/lib/models-tools'

const props = defineProps<{
  models: PersonalModelEfficiencyItem[]
  selectedModel: string | null
  isFetching?: boolean
}>()

const emit = defineEmits<{
  toggleModel: [model: string]
}>()

const activeMetric = ref<ModelCompareMetric>('tokens')

const rows = computed(() => buildModelCompareRows(props.models, activeMetric.value))

const metricHint = computed(() => {
  switch (activeMetric.value) {
    case 'tokens':
      return '按总 Token 消耗排序 · 点击模型可筛选全页'
    case 'cost':
      return '按模型公开单价与缓存档位估算 USD 额度'
    case 'speed':
      return '按有效耗时请求加权计算输出速度（含思考 Token）'
    case 'turnDuration':
      return '按含该模型的有效轮次平均耗时排序（单轮 30 分钟封顶）'
    default:
      return '进度条按 0%–100% 绝对比例展示（缓存读取 ÷ 总输入）'
  }
})
</script>

<template>
  <section
    class="ds-card ds-card--pad flex flex-col pt-[18px]"
    aria-label="模型多维效率对比"
  >
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon"><GoogleIcon name="psychology" :size="20" /></span>
        <h2 class="ds-card__title truncate">模型对比</h2>
      </div>

      <div
        class="inline-flex max-w-full flex-wrap items-center rounded-full bg-(--md-sys-color-surface-container) p-0.5"
        role="group"
        aria-label="模型对比指标"
      >
        <button
          v-for="option in MODEL_COMPARE_METRIC_OPTIONS"
          :key="option.value"
          type="button"
          :aria-pressed="activeMetric === option.value"
          :class="[
            'h-7 cursor-pointer rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            activeMetric === option.value
              ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="activeMetric = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </header>

    <div class="mt-4 flex-1">
      <div
        v-if="rows.length === 0"
        class="flex min-h-[220px] items-center justify-center text-center"
      >
        <span class="ds-micro text-muted-foreground">当前条件下暂无模型数据</span>
      </div>

      <ul
        v-else
        role="list"
        :class="['space-y-1.5 transition-opacity duration-150', isFetching && 'opacity-70']"
      >
        <li v-for="(row, index) in rows" :key="row.key">
          <button
            type="button"
            :title="row.detailTitle"
            :aria-pressed="selectedModel === row.key"
            :class="[
              '-mx-2.5 block w-[calc(100%+20px)] cursor-pointer rounded-xl px-2.5 py-2 text-left transition-colors',
              selectedModel === row.key
                ? 'bg-(--md-sys-color-secondary-container)/45'
                : 'hover:bg-(--md-sys-color-surface-container-low)',
            ]"
            @click="emit('toggleModel', row.key)"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex min-w-0 flex-1 items-center gap-2">
                <span class="ds-num w-4 shrink-0 text-xs text-muted-foreground">
                  {{ index + 1 }}
                </span>
                <span
                  :class="[
                    'min-w-0 truncate font-medium text-foreground',
                    index === 0 ? 'text-[15px] uppercase' : 'text-sm',
                  ]"
                >
                  {{ row.label }}
                </span>
                <span
                  v-if="row.primaryReasoningEffort && row.primaryReasoningEffort !== 'none'"
                  :class="[
                    'inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-medium',
                    reasoningEffortTagClass(row.primaryReasoningEffort),
                  ]"
                >
                  {{ formatReasoningEffortChip(row.primaryReasoningEffort) }}
                </span>
              </div>

              <div class="ds-num flex shrink-0 items-baseline gap-2.5 text-sm">
                <span class="font-medium text-foreground">{{ row.formattedValue }}</span>
                <span class="min-w-[74px] text-right text-xs text-muted-foreground">
                  {{ row.secondaryText }}
                </span>
              </div>
            </div>

            <ProgressMeter
              class="mt-1.5 h-1.5"
              :value="row.ratio"
              :label="`${row.label} ${row.formattedValue}`"
            />
          </button>
        </li>
      </ul>
    </div>

    <footer class="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
      <span class="ds-micro text-muted-foreground">{{ metricHint }}</span>
      <button
        v-if="selectedModel"
        type="button"
        class="ds-btn ds-btn--text ds-btn--sm"
        @click="emit('toggleModel', selectedModel)"
      >
        清除模型筛选
      </button>
    </footer>
  </section>
</template>
