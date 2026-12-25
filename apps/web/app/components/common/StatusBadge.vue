<script setup lang="ts">
import { computed } from 'vue'

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

const props = withDefaults(
  defineProps<{
    label: string
    tone?: StatusTone
    icon?: string
  }>(),
  { tone: 'neutral', icon: undefined }
)

const DEFAULT_ICONS: Record<StatusTone, string> = {
  success: 'check_circle',
  warning: 'warning',
  danger: 'error',
  info: 'info',
  neutral: 'do_not_disturb_on',
}

const iconName = computed(() => props.icon ?? DEFAULT_ICONS[props.tone])
</script>

<template>
  <span :class="['ds-badge', tone !== 'neutral' && `ds-badge--${tone}`]">
    <GoogleIcon :name="iconName" filled :size="16" />
    {{ label }}
  </span>
</template>
