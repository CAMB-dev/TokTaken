<script setup lang="ts">
import type { DeviceKind } from '@toktaken/shared'
import { DEVICE_KIND_OPTIONS } from '~/lib/device-utils'

defineProps<{
  disabled?: boolean
}>()

const model = defineModel<DeviceKind>({ required: true })
</script>

<template>
  <div
    class="grid grid-cols-2 gap-2 sm:grid-cols-5"
    role="radiogroup"
    aria-label="选择设备类型"
  >
    <button
      v-for="item in DEVICE_KIND_OPTIONS"
      :key="item.kind"
      type="button"
      role="radio"
      :aria-checked="model === item.kind"
      :disabled="disabled"
      :class="[
        'flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] px-2 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50',
        model === item.kind
          ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
          : 'bg-(--md-sys-color-surface-container) text-foreground hover:bg-(--md-sys-color-surface-container-high)',
      ]"
      @click="model = item.kind"
    >
      <GoogleIcon
        :name="item.icon"
        :size="20"
        :class="model === item.kind ? 'text-primary' : 'text-muted-foreground'"
      />
      <span class="text-xs font-medium leading-4">{{ item.label }}</span>
    </button>
  </div>
</template>
