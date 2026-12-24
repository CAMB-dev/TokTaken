<script setup lang="ts">
definePageMeta({
  layout: 'console',
  wideContent: true,
})

useHead({
  title: 'Token 统计 — TokTaken 控制台',
})
</script>

<template>
  <div class="space-y-6 pt-2">
    <PageHeader
      title="Token 统计"
      description="按时间、缓存命中、模型、Agent Harness 与接入设备实时追踪你的个人 LLM Token 消耗与调用性能。"
    />
    <PersonalAnalyticsDashboard />
  </div>
</template>
