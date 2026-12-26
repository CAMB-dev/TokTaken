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
      ? `${routeOrganizationScope.value.name} — TokTaken 控制台`
      : '组织总览 — TokTaken 控制台'
  ),
})
</script>

<template>
  <OrganizationScopeViewGuard
    v-slot="{ organizationId, organizationSlug }"
    loading-variant="overview"
  >
    <ConsoleOrganizationHomeView
      :organization-id="organizationId"
      :organization-slug="organizationSlug"
    />
  </OrganizationScopeViewGuard>
</template>
