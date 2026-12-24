<script setup lang="ts">
import { CONSOLE_NAV_ITEMS } from '~/lib/console-nav'

const route = useRoute()

const emit = defineEmits<{
  navigate: []
}>()

function isRouteActive(path?: string): boolean {
  if (!path) return false
  if (path === '/') return route.path === '/'
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <nav class="flex flex-col gap-1.5" aria-label="控制台导航">
    <ConsoleSidebarNavItem
      v-for="item in CONSOLE_NAV_ITEMS"
      :key="item.id"
      :item="item"
      :active="isRouteActive(item.to)"
      @navigate="emit('navigate')"
    />
  </nav>
</template>
