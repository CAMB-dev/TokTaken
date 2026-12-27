<script setup lang="ts">
defineProps<{
  selectedHarness: string | null
  selectedModel: string | null
}>()

const emit = defineEmits<{
  clearHarness: []
  clearModel: []
  reset: []
}>()
</script>

<template>
  <div v-if="selectedHarness || selectedModel" class="flex flex-wrap items-center gap-2">
    <span class="ds-micro text-muted-foreground">当前筛选：</span>
    <button
      v-if="selectedHarness"
      type="button"
      class="ds-chip ds-state is-selected"
      @click="emit('clearHarness')"
    >
      <span>Harness：{{ selectedHarness }}</span>
      <GoogleIcon name="close" :size="16" />
    </button>
    <button
      v-if="selectedModel"
      type="button"
      class="ds-chip ds-state is-selected"
      @click="emit('clearModel')"
    >
      <span>模型：{{ selectedModel }}</span>
      <GoogleIcon name="close" :size="16" />
    </button>
    <button type="button" class="ds-btn ds-btn--text ds-btn--sm" @click="emit('reset')">
      重置筛选
    </button>
  </div>
</template>
