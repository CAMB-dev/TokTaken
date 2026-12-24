<script setup lang="ts">
definePageMeta({
  layout: 'console',
})

useHead({
  title: '个人与组织 — TokTaken 控制台',
})
</script>

<template>
  <div class="space-y-6 pt-2">
    <PageHeader
      title="个人与组织"
      description="管理您的个人统计空间与多成员组织视角，所有 Token 消耗与配额按空间严格隔离。"
    />
    <WorkspaceScopeOverview />
  </div>
</template>
