<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '设备与密钥 — TokTaken 控制台',
})
</script>

<template>
  <div>
    <PageHeader title="设备与密钥" description="每台设备使用独立密钥，用量按设备归属" />
    <DeviceOverviewSection />
  </div>
</template>
