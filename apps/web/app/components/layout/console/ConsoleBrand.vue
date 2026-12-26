<script setup lang="ts">
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { scopeOverviewPath } = useWorkspaceScope()
</script>

<template>
  <NuxtLink :to="scopeOverviewPath" class="ds-topbar__title gap-1.5 rounded-full">
    <b>TokTaken</b>
    <span>控制台</span>
  </NuxtLink>
</template>
