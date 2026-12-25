<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 18 })
</script>

<template>
  <GoogleIcon name="progress_activity" :size="size" class="animate-spin" />
</template>
