<script setup lang="ts">
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

definePageMeta({
  layout: false,
})

const { isAuthenticated, isPending, isError, data } = useAuthSessionQuery()
</script>

<template>
  <AuthLoadingScreen v-if="isPending && !data && !isError" />
  <NuxtLayout v-else-if="isAuthenticated" name="console">
    <ConsoleHomeView />
  </NuxtLayout>
  <NuxtLayout v-else name="public">
    <PublicHomeView />
  </NuxtLayout>
</template>
