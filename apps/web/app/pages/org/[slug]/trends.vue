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
      ? `${routeOrganizationScope.value.name} · 趋势 — TokTaken 控制台`
      : '趋势 — TokTaken 控制台'
  ),
})
</script>

<template>
  <OrganizationScopeViewGuard v-slot="{ organizationId, organizationName }">
    <OrganizationTrendsView
      :organization-id="organizationId"
      :organization-name="organizationName"
    />
  </OrganizationScopeViewGuard>
</template>
