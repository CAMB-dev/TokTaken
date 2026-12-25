<script setup lang="ts">
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeOrganizationId, activeScopeLabel } = useWorkspaceScope()
</script>

<template>
  <ConsoleOrganizationHomeView
    v-if="activeOrganizationId"
    :organization-id="activeOrganizationId"
    :organization-name="activeScopeLabel"
  />
  <ConsolePersonalHomeView v-else />
</template>
