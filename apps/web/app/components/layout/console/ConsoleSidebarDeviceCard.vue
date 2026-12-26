<script setup lang="ts">
defineProps<{
  active: boolean
}>()
</script>

<template>
  <div :class="['ds-sidebar-guide-card w-full px-4 pt-5 pb-4 text-left', active && 'is-active']">
    <span class="ds-sidebar-guide-card__spark ds-sidebar-guide-card__spark--lg" aria-hidden="true" />
    <span class="ds-sidebar-guide-card__spark ds-sidebar-guide-card__spark--sm" aria-hidden="true" />

    <div class="relative z-1">
      <p class="ds-title-s pr-8 text-foreground">开始收集 Token 数据</p>
      <p class="ds-micro mt-1.5 leading-5 text-muted-foreground">
        接入你的开发设备，自动追踪每一次 AI 对话的用量与成本。
      </p>
      <NuxtLink
        to="/devices"
        :aria-current="active ? 'page' : undefined"
        class="ds-btn ds-btn--tonal ds-btn--sm mt-2.5 w-full text-xs"
      >
        立即开始
      </NuxtLink>
    </div>
  </div>
</template>
