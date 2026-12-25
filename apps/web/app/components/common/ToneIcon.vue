<script setup lang="ts">
import type { Tone } from '~/lib/tones'

withDefaults(
  defineProps<{
    name: string
    tone: Tone
    size?: 'md' | 'lg'
  }>(),
  { size: 'md' }
)
</script>

<template>
  <span
    :class="['ds-avatar', `ds-tone-${tone}`, size === 'lg' ? 'ds-avatar--lg' : 'size-9']"
    aria-hidden="true"
  >
    <GoogleIcon :name="name" filled :size="size === 'lg' ? 24 : 20" />
  </span>
</template>
