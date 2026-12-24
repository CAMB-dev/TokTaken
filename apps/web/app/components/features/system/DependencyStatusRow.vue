<script setup lang="ts">
import type { HealthDependencyStatus } from '@toktaken/shared'
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'

const props = defineProps<{
  name: string
  role: string
  dependency?: HealthDependencyStatus
}>()

const tone = computed(() => {
  switch (props.dependency?.status) {
    case 'up':
      return 'healthy' as const
    case 'degraded':
      return 'degraded' as const
    case 'down':
      return 'down' as const
    default:
      return 'neutral' as const
  }
})

const statusLabel = computed(() => {
  if (!props.dependency) return 'Pending'
  const latency = props.dependency.latencyMs !== undefined ? ` (${props.dependency.latencyMs}ms)` : ''
  return `${props.dependency.status.toUpperCase()}${latency}`
})
</script>

<template>
  <div class="flex flex-col gap-2 rounded-lg border p-3.5 sm:flex-row sm:items-center sm:justify-between">
    <div class="space-y-0.5">
      <div class="flex items-center gap-2">
        <span class="text-sm font-medium text-foreground">{{ props.name }}</span>
        <Badge v-if="props.dependency?.driver" variant="secondary" class="font-mono text-[11px]">
          {{ props.dependency.driver }}
        </Badge>
      </div>
      <p class="text-xs text-muted-foreground">
        {{ props.dependency?.message ?? props.role }}
      </p>
    </div>
    <StatusIndicator :tone="tone" :label="statusLabel" />
  </div>
</template>
