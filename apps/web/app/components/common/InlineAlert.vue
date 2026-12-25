<script setup lang="ts">
withDefaults(
  defineProps<{
    tone?: 'info' | 'success' | 'warning' | 'danger'
    title?: string
  }>(),
  { tone: 'danger', title: undefined }
)

const icons = { info: 'info', success: 'check_circle', warning: 'warning', danger: 'error' } as const
</script>

<template>
  <div
    :class="['ds-alert items-start text-left', `ds-alert--${tone}`]"
    :role="tone === 'danger' ? 'alert' : 'status'"
  >
    <GoogleIcon :name="icons[tone]" filled :size="20" />
    <div class="min-w-0 flex-1">
      <p v-if="title" class="ds-alert__title">{{ title }}</p>
      <slot />
    </div>
    <div v-if="$slots.action" class="-my-1.5 shrink-0">
      <slot name="action" />
    </div>
  </div>
</template>
