<script setup lang="ts">
import { computed } from 'vue'

definePageMeta({
  layout: 'auth',
})

const route = useRoute()

const sessionToken = computed(() => {
  const raw = Array.isArray(route.params.token) ? route.params.token[0] : route.params.token
  return typeof raw === 'string' ? raw : ''
})

useHead({
  title: '授权设备 — TokTaken',
})
</script>

<template>
  <DeviceAuthorizeConsentCard :token="sessionToken" />
</template>
