<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '个人访问令牌 (PAT) — TokTaken 控制台',
})
</script>

<template>
  <div class="space-y-6 pt-2">
    <PageHeader
      title="个人访问令牌 (PAT)"
      description="为本地 Agent Harness、CLI 工具与自动化任务签发细粒度访问令牌。"
    />
    <PatOverviewSection />
  </div>
</template>
