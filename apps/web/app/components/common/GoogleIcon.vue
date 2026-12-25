<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    name: string
    filled?: boolean
    size?: number
    class?: HTMLAttributes['class']
  }>(),
  {
    filled: false,
    size: 20,
    class: undefined,
  }
)

const iconStyle = computed(() => {
  const opsz = Math.min(48, Math.max(20, props.size))
  return {
    fontSize: `${props.size}px`,
    fontVariationSettings: `'FILL' ${props.filled ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${opsz}`,
  }
})
</script>

<template>
  <span
    :class="cn('google-icon inline-flex shrink-0 items-center justify-center select-none leading-none', props.class)"
    :style="iconStyle"
    aria-hidden="true"
  >{{ props.name }}</span>
</template>
