<script setup lang="ts">
import { Activity } from '@lucide/vue'
</script>

<template>
  <NuxtLink to="/" class="flex items-center gap-2.5 px-2 py-1.5">
    <div
      class="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"
    >
      <Activity class="size-4" />
    </div>
    <div class="flex flex-col leading-tight">
      <span class="text-sm font-semibold tracking-tight text-foreground">TokTaken</span>
      <span class="text-[11px] text-muted-foreground">Token Telemetry</span>
    </div>
  </NuxtLink>
</template>
