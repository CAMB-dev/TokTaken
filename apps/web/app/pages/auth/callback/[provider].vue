<script setup lang="ts">
definePageMeta({
  layout: 'auth',
})

useHead({
  title: '正在登录 — TokTaken',
})
</script>

<template>
  <OAuthCallbackCard />
</template>
