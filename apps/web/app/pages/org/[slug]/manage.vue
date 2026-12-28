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
      ? `${routeOrganizationScope.value.name} · 管理 — TokTaken 控制台`
      : '组织管理 — TokTaken 控制台'
  ),
})
</script>

<template>
  <OrganizationScopeViewGuard v-slot="{ organizationId }" require-admin>
    <OrganizationDetailView :organization-id="organizationId" in-organization-scope />
  </OrganizationScopeViewGuard>
</template>
