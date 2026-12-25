<template>
  <div class="ds-card">
    <EmptyState
      icon="insights"
      title="这段时间没有 Token 记录"
      description="接入设备并开始上报后，这里会显示用量趋势、缓存命中率和模型分布。"
    >
      <NuxtLink to="/devices" class="ds-btn ds-btn--tonal">查看接入步骤</NuxtLink>
    </EmptyState>
  </div>
</template>
