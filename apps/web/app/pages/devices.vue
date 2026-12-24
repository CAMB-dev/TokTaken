<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '设备与密钥 — TokTaken 控制台',
})
</script>

<template>
  <div class="space-y-6 pt-2">
    <PageHeader
      title="设备与密钥"
      description="为每台电脑、Mac、服务器或虚拟机注册独立设备并管理专属设备密钥，实现精确到设备的 Token 遥测归因。"
    />
    <DeviceOverviewSection />
  </div>
</template>
