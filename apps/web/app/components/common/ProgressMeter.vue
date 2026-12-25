<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  /** 0–1 */
  value: number
  label: string
}>()

const percent = computed(() => Math.max(0, Math.min(1, props.value)) * 100)
</script>

<template>
  <span
    class="ds-progress ds-mark-primary"
    role="meter"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="Math.round(percent)"
    :aria-label="label"
  >
    <span v-if="percent > 0" class="ds-progress__bar" :style="{ width: `max(${percent}%, 4px)` }" />
    <span v-if="percent < 100" class="ds-progress__rest" />
  </span>
</template>
