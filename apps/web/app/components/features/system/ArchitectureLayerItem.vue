<script setup lang="ts">
import { Badge } from '~/components/ui/badge'

defineProps<{
  scope: string
  stack: string
  summary: string
}>()
</script>

<template>
  <div class="flex flex-col gap-1.5 rounded-lg border p-3.5">
    <div class="flex items-center justify-between gap-2">
      <span class="font-mono text-xs font-semibold text-foreground">{{ scope }}</span>
      <Badge variant="outline" class="text-[11px]">{{ stack }}</Badge>
    </div>
    <p class="text-xs leading-relaxed text-muted-foreground">
      {{ summary }}
    </p>
  </div>
</template>
