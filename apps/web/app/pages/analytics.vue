<script setup lang="ts">
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

definePageMeta({
  layout: 'console',
})

useHead({
  title: 'Token 统计 — TokTaken 控制台',
})

const { activeOrganizationId, activeScopeLabel } = useWorkspaceScope()
</script>

<template>
  <OrganizationAnalyticsDashboard
    v-if="activeOrganizationId"
    :organization-id="activeOrganizationId"
    :organization-name="activeScopeLabel"
  />
  <PersonalAnalyticsDashboard v-else />
</template>
