<script setup lang="ts">
import { cn } from '~/lib/utils'

withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg'
  }>(),
  {
    size: 'md',
  }
)

const sizeClasses: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'size-7 rounded-lg',
  md: 'size-8 rounded-xl',
  lg: 'size-11 rounded-2xl',
}
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-xs',
        sizeClasses[size]
      )
    "
    aria-hidden="true"
  >
    <svg viewBox="0 0 24 24" class="size-[58%]" fill="none" stroke="currentColor" stroke-width="2.2">
      <path stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M12 7v11" />
      <circle cx="17.5" cy="15.5" r="2.5" fill="currentColor" stroke="none" />
      <circle cx="6.5" cy="15.5" r="1.75" fill="currentColor" stroke="none" opacity="0.65" />
    </svg>
  </span>
</template>
