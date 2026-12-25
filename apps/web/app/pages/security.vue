<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '安全性与登录 — TokTaken 控制台',
})
</script>

<template>
  <div>
    <PageHeader title="安全性与登录" />
    <SecurityOverview />
  </div>
</template>
