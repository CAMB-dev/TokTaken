<script setup lang="ts">
import { computed } from 'vue'
import { useHealthQuery } from '~/composables/queries/useHealthQuery'

const { data, isLoading, isError } = useHealthQuery()

const statusMeta = computed(() => {
  if (isLoading.value) {
    return { tone: 'neutral' as const, label: 'Checking API…', pulse: true }
  }
  if (isError.value || !data.value) {
    return { tone: 'down' as const, label: 'API Offline', pulse: false }
  }
  if (data.value.status === 'ok') {
    return { tone: 'healthy' as const, label: 'API Connected', pulse: true }
  }
  return { tone: 'degraded' as const, label: 'API Degraded', pulse: false }
})
</script>

<template>
  <StatusIndicator :tone="statusMeta.tone" :label="statusMeta.label" :pulse="statusMeta.pulse" />
</template>
