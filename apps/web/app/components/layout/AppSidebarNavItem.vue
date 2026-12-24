<script setup lang="ts">
import type { Component } from 'vue'
import { computed } from 'vue'

const props = defineProps<{
  to: string
  label: string
  icon: Component
  disabled?: boolean
}>()

const route = useRoute()
const isActive = computed(() => route.path === props.to)
</script>

<template>
  <NuxtLink
    v-if="!props.disabled"
    :to="props.to"
    :class="[
      'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
      isActive
        ? 'bg-secondary text-secondary-foreground'
        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
    ]"
  >
    <component :is="props.icon" class="size-4 shrink-0" />
    <span class="truncate">{{ props.label }}</span>
  </NuxtLink>
  <div
    v-else
    class="flex cursor-not-allowed items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground/60"
  >
    <span class="flex items-center gap-2.5 truncate">
      <component :is="props.icon" class="size-4 shrink-0" />
      <span class="truncate">{{ props.label }}</span>
    </span>
    <span class="text-[10px] uppercase tracking-wider">Soon</span>
  </div>
</template>
