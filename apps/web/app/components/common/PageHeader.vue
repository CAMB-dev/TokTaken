<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <header class="ds-pagehead">
    <div class="min-w-0">
      <h1 class="ds-h1">{{ title }}</h1>
      <p v-if="description" class="ds-caption mt-1">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" class="ds-pagehead__actions">
      <slot name="actions" />
    </div>
  </header>
</template>
