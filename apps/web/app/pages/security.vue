<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '安全性与登录 — TokTaken 控制台',
})
</script>

<template>
  <div class="space-y-6 pt-2">
    <PageHeader
      title="安全性与登录"
      description="查看已绑定的 GitHub 与手机号 (Logto) 第三方身份及当前浏览器会话状态。"
    />
    <LinkedIdentitiesCard />
  </div>
</template>
