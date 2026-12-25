<script setup lang="ts">
import type { Tone } from '~/lib/tones'

defineProps<{
  title: string
  description: string
  icon: string
  tone: Tone
}>()
</script>

<template>
  <article class="ds-card ds-card--pad">
    <ToneIcon :name="icon" :tone="tone" size="lg" />
    <h3 class="ds-title-l mt-6">{{ title }}</h3>
    <p class="ds-caption mt-2 max-w-[68ch]">{{ description }}</p>
  </article>
</template>
