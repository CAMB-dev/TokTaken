<script setup lang="ts">
import { computed } from 'vue'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

definePageMeta({
  layout: 'console',
})

const { routeOrganizationScope } = useWorkspaceScope()

useHead({
  title: computed(() =>
    routeOrganizationScope.value
      ? `${routeOrganizationScope.value.name} · Token 统计 — TokTaken 控制台`
      : 'Token 统计 — TokTaken 控制台'
  ),
})
</script>

<template>
  <OrganizationScopeViewGuard
    v-slot="{ organizationId, organizationName }"
    loading-variant="analytics"
  >
    <OrganizationAnalyticsDashboard
      :organization-id="organizationId"
      :organization-name="organizationName"
    />
  </OrganizationScopeViewGuard>
</template>
