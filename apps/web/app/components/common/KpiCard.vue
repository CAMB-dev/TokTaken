<script setup lang="ts">
export interface KpiMeter {
  /** 0–1 */
  value: number
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral'
  leftLabel: string
  leftValue: string
  rightLabel: string
  rightValue: string
}

defineProps<{
  title: string
  value: string
  unit?: string
  caption?: string
  icon?: string
  /** 悬停时显示的完整数值 */
  exact?: string
  meter: KpiMeter
}>()
</script>

<template>
  <article class="ds-card ds-card--pad flex flex-col">
    <header class="ds-card__head">
      <span v-if="icon" class="ds-card__icon"><GoogleIcon :name="icon" :size="20" /></span>
      <h3 class="ds-card__title">{{ title }}</h3>
    </header>
    <p v-if="caption" class="ds-card__sub">{{ caption }}</p>

    <p class="ds-figure mt-5" :title="exact">
      {{ value }}<span v-if="unit" class="ds-unit">{{ unit }}</span>
    </p>

    <div class="mt-auto grid gap-2.5 pt-6">
      <div class="ds-micro flex justify-between gap-3">
        <span>{{ meter.leftLabel }}</span>
        <span>{{ meter.rightLabel }}</span>
      </div>
      <TickBar
        :value="meter.value"
        :tone="meter.tone"
        :label="`${title}：${meter.leftLabel} ${meter.leftValue}，${meter.rightLabel} ${meter.rightValue}`"
      />
      <div class="ds-micro ds-num flex justify-between gap-3">
        <span>{{ meter.leftValue }}</span>
        <span>{{ meter.rightValue }}</span>
      </div>
    </div>
  </article>
</template>
