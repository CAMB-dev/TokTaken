<script setup lang="ts">
const footerLinks = [
  { label: '隐私权', to: '/security' },
  { label: '条款', to: '/security' },
  { label: '帮助', to: '/security' },
  { label: '关于', to: '/' },
] as const
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pt-4 text-xs text-muted-foreground">
    <NuxtLink
      v-for="link in footerLinks"
      :key="link.label"
      :to="link.to"
      class="transition-colors hover:text-foreground"
    >
      {{ link.label }}
    </NuxtLink>
  </div>
</template>
