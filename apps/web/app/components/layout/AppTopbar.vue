<script setup lang="ts">
import { Badge } from '~/components/ui/badge'
</script>

<template>
  <header class="flex h-14 shrink-0 items-center justify-between border-b bg-background/80 px-6">
    <div class="flex items-center gap-2">
      <span class="text-sm font-medium text-foreground">Workspace</span>
      <Badge variant="outline" class="font-mono text-[11px]">v0.1.0</Badge>
    </div>
    <SystemHealthBadge />
  </header>
</template>
