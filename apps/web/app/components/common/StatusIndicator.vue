<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '~/lib/utils'

type StatusTone = 'healthy' | 'degraded' | 'down' | 'neutral'

const props = withDefaults(
  defineProps<{
    tone?: StatusTone
    label: string
    pulse?: boolean
  }>(),
  {
    tone: 'neutral',
    pulse: false,
  }
)

const dotClass = computed(() => {
  switch (props.tone) {
    case 'healthy':
      return 'bg-emerald-500'
    case 'degraded':
      return 'bg-amber-500'
    case 'down':
      return 'bg-destructive'
    default:
      return 'bg-muted-foreground'
  }
})
</script>

<template>
  <span class="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
    <span class="relative flex size-2">
      <span
        v-if="props.pulse"
        :class="cn('absolute inline-flex size-full animate-ping rounded-full opacity-75', dotClass)"
      />
      <span :class="cn('relative inline-flex size-2 rounded-full', dotClass)" />
    </span>
    <span>{{ props.label }}</span>
  </span>
</template>
