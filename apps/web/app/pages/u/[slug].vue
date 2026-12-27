<script setup lang="ts">
import { computed } from 'vue'

definePageMeta({
  layout: false,
})

const route = useRoute()
const slug = computed(() => {
  const raw = route.params.slug
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '')
})
</script>

<template>
  <PublicProfileView :slug="slug" />
</template>
