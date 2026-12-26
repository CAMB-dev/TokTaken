<script setup lang="ts">
defineProps<{
  scopeLabel: string
}>()

const emit = defineEmits<{
  click: []
}>()
</script>

<template>
  <button
    type="button"
    class="ds-device-create-card group flex min-h-[208px] w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-[16px] p-6 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    @click="emit('click')"
  >
    <span
      class="flex h-12 w-12 items-center justify-center rounded-full bg-(--md-sys-color-primary-container) text-(--md-sys-color-on-primary-container) transition-transform group-hover:scale-105"
      aria-hidden="true"
    >
      <GoogleIcon name="add" :size="24" />
    </span>
    <span class="space-y-1">
      <span class="ds-title-m block text-foreground">接入新设备</span>
      <span class="ds-micro block max-w-[26ch] text-(--md-sys-color-outline)">
        在「{{ scopeLabel }}」下通过命令行授权并配置上报插件
      </span>
    </span>
  </button>
</template>
