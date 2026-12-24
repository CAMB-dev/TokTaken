<script setup lang="ts">
import { ref } from 'vue'

const mobileDrawerOpen = ref(false)
</script>

<template>
  <div class="flex min-h-screen flex-col bg-background text-foreground">
    <ConsoleTopbar @open-mobile-menu="mobileDrawerOpen = true" />
    <ConsoleMobileDrawer v-model:open="mobileDrawerOpen" />

    <div class="flex flex-1">
      <ConsoleSidebar />
      <main class="flex-1 min-w-0 px-4 pt-3 pb-10 sm:px-8 lg:px-12">
        <div class="mx-auto w-full max-w-4xl">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>
