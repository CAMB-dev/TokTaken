<script setup lang="ts">
defineProps<{
  icon: string
  title: string
  description?: string
}>()
</script>

<template>
  <div class="ds-empty flex-1 justify-center">
    <span class="ds-empty__mark"><GoogleIcon :name="icon" :size="24" /></span>
    <p class="ds-empty__title">{{ title }}</p>
    <p v-if="description" class="ds-caption max-w-[56ch]">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4 flex flex-wrap justify-center gap-2">
      <slot />
    </div>
  </div>
</template>
