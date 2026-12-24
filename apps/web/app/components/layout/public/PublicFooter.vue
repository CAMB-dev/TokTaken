<template>
  <footer class="border-t border-border/60 bg-background">
    <div
      class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-2">
        <span class="font-medium text-foreground">TokTaken</span>
        <span>·</span>
        <span>中心化实时 LLM Token 统计与多租户遥测平台</span>
      </div>
      <div class="flex items-center gap-5">
        <span>PostgreSQL / TimescaleDB</span>
        <span>Apache Doris Ready</span>
        <NuxtLink to="/login" class="font-medium text-primary hover:underline">
          控制台登录
        </NuxtLink>
      </div>
    </div>
  </footer>
</template>
