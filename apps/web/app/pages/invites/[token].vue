<script setup lang="ts">
import { computed } from 'vue'

definePageMeta({
  layout: 'auth',
})

const route = useRoute()

const inviteToken = computed(() => {
  const raw = Array.isArray(route.params.token) ? route.params.token[0] : route.params.token
  return typeof raw === 'string' ? raw : ''
})

useHead({
  title: '加入组织邀请 — TokTaken',
})
</script>

<template>
  <OrganizationInviteConsentCard :token="inviteToken" />
</template>
