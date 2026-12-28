<script setup lang="ts">
defineProps<{
  title?: string
}>()
</script>

<template>
  <section class="space-y-2">
    <h3 v-if="title" class="px-1 text-[12px] font-medium text-muted-foreground">
      {{ title }}
    </h3>
    <div
      class="divide-y divide-(--md-sys-color-outline-variant)/35 overflow-hidden rounded-[16px] bg-(--md-sys-color-surface-container-low)"
    >
      <slot />
    </div>
  </section>
</template>
