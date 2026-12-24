<script setup lang="ts">
import { Database } from '@lucide/vue'
</script>

<template>
  <div class="rounded-lg border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground">
    <div class="flex items-center gap-1.5 font-medium text-foreground">
      <Database class="size-3.5" />
      <span>Pluggable Time-Series</span>
    </div>
    <p class="mt-1 leading-relaxed">PostgreSQL / TimescaleDB active · Apache Doris ready</p>
  </div>
</template>
