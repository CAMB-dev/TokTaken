<script setup lang="ts">
import { BarChart3, Cpu, Gauge, KeyRound, Layers } from '@lucide/vue'

const navigationItems = [
  { to: '/', label: 'Overview', icon: Gauge, disabled: false },
  { to: '/telemetry', label: 'Token Streams', icon: BarChart3, disabled: true },
  { to: '/harnesses', label: 'Harnesses', icon: Cpu, disabled: true },
  { to: '/projects', label: 'Projects', icon: Layers, disabled: true },
  { to: '/keys', label: 'Ingestion Keys', icon: KeyRound, disabled: true },
] as const
</script>

<template>
  <nav aria-label="Primary Navigation" class="flex flex-col gap-1">
    <AppSidebarNavItem
      v-for="item in navigationItems"
      :key="item.to"
      :to="item.to"
      :label="item.label"
      :icon="item.icon"
      :disabled="item.disabled"
    />
  </nav>
</template>
