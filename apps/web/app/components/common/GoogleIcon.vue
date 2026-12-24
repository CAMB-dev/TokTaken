<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    name: string
    filled?: boolean
    size?: number
    weight?: 300 | 400 | 500 | 600
    grade?: number
    class?: HTMLAttributes['class']
  }>(),
  {
    filled: false,
    size: 20,
    weight: 400,
    grade: 0,
    class: undefined,
  }
)

const iconStyle = computed(() => {
  const opsz = Math.min(48, Math.max(20, props.size))
  return {
    fontSize: `${props.size}px`,
    fontVariationSettings: `'FILL' ${props.filled ? 1 : 0}, 'wght' ${props.weight}, 'GRAD' ${props.grade}, 'opsz' ${opsz}`,
  }
})
</script>

<template>
  <span
    :class="cn('material-symbols-outlined inline-flex shrink-0 items-center justify-center select-none leading-none', props.class)"
    :style="iconStyle"
    aria-hidden="true"
  >{{ props.name }}</span>
</template>
