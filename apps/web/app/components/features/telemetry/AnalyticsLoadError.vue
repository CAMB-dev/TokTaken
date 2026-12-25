<script setup lang="ts">
defineProps<{ message: string }>()

const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="ds-card" role="alert">
    <EmptyState icon="cloud_off" title="无法加载 Token 统计" :description="message">
      <button type="button" class="ds-btn ds-btn--tonal" @click="emit('retry')">重新加载</button>
    </EmptyState>
  </div>
</template>
