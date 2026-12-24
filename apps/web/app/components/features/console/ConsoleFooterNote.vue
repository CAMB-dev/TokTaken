<script setup lang="ts">
import { ShieldCheck } from '@lucide/vue'
</script>

<template>
  <footer class="mt-10 flex flex-col items-center justify-center gap-3 px-4 pt-4 text-center sm:flex-row">
    <p class="max-w-xl text-xs leading-relaxed text-muted-foreground">
      只有您本人及已授权的组织成员可以查看对应空间的遥测数据。TokTaken 采用 HttpOnly 会话 Cookie
      与细粒度 PAT 隔离保护您的身份与 Token 分析记录。
      <NuxtLink to="/security" class="font-medium text-primary hover:underline">
        了解安全详情
      </NuxtLink>
    </p>
    <span
      class="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-nav-sky text-nav-sky-foreground"
      aria-hidden="true"
    >
      <ShieldCheck class="size-4" />
    </span>
  </footer>
</template>
