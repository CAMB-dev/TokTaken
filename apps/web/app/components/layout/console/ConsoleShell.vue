<script setup lang="ts">
import { computed, ref } from 'vue'
import { cn } from '~/lib/utils'

const route = useRoute()
const mobileDrawerOpen = ref(false)
const isWideContent = computed(() => Boolean(route.meta.wideContent))
</script>

<template>
  <div class="flex min-h-screen flex-col bg-background text-foreground">
    <ConsoleTopbar @open-mobile-menu="mobileDrawerOpen = true" />
    <ConsoleMobileDrawer v-model:open="mobileDrawerOpen" />

    <div class="flex flex-1">
      <ConsoleSidebar />
      <main class="flex-1 min-w-0 px-4 pt-3 pb-10 sm:px-8 lg:px-12">
        <div :class="cn('mx-auto w-full', isWideContent ? 'max-w-6xl' : 'max-w-4xl')">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>
