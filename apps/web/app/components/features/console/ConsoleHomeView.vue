<script setup lang="ts">
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

useHead({
  title: '总览 — TokTaken 控制台',
})

const { activeOrganizationId } = useWorkspaceScope()
</script>

<template>
  <ConsoleOrganizationHomeView
    v-if="activeOrganizationId"
    :organization-id="activeOrganizationId"
  />
  <ConsolePersonalHomeView v-else />
</template>
