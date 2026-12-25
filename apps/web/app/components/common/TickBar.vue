<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    /** 0–1 */
    value: number
    label: string
    tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral'
  }>(),
  { tone: 'primary' }
)

const percent = computed(() => Math.max(0, Math.min(1, props.value)) * 100)
</script>

<template>
  <div
    :class="['ds-tickbar ds-ticks', `ds-mark-${tone}`]"
    role="meter"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(percent)"
    :aria-label="label"
  >
    <!-- 非零值至少占一格刻度，避免很小的比例被画成空条 -->
    <span class="ds-tickbar__fill" :style="{ width: `max(${percent}%, ${percent > 0 ? 2 : 0}px)` }" />
  </div>
</template>
