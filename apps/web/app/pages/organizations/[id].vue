<script setup lang="ts">
import { computed } from 'vue'

definePageMeta({
  layout: 'console',
})

const route = useRoute()

const organizationId = computed(() => {
  const raw = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id
  const parsed = Number.parseInt(String(raw ?? ''), 10)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0
})

useHead({
  title: '组织管理 — TokTaken 控制台',
})
</script>

<template>
  <div class="pt-2">
    <OrganizationDetailView :organization-id="organizationId" />
  </div>
</template>
