<script setup lang="ts">
import { HoverCard, HoverCardContent, HoverCardTrigger } from '~/components/ui/hover-card'
import { cn } from '~/lib/utils'

withDefaults(
  defineProps<{
    side?: 'top' | 'bottom' | 'left' | 'right'
    align?: 'start' | 'center' | 'end'
    sideOffset?: number
    openDelay?: number
    closeDelay?: number
    contentClass?: string
  }>(),
  {
    side: 'top',
    align: 'center',
    sideOffset: 8,
    openDelay: 120,
    closeDelay: 120,
    contentClass: undefined,
  }
)
</script>

<template>
  <HoverCard :open-delay="openDelay" :close-delay="closeDelay">
    <HoverCardTrigger as-child>
      <slot />
    </HoverCardTrigger>
    <HoverCardContent
      :side="side"
      :align="align"
      :side-offset="sideOffset"
      :class="cn('ds-info-popover', contentClass)"
    >
      <slot name="content" />
    </HoverCardContent>
  </HoverCard>
</template>
