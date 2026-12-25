<script setup lang="ts" generic="T extends string">
defineProps<{
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
}>()

const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="ds-tabs ds-tabs--seg" role="group" :aria-label="label">
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      :class="['ds-tab', model === option.value && 'is-active']"
      :aria-pressed="model === option.value"
      @click="model = option.value"
    >
      {{ option.label }}
    </button>
  </div>
</template>
