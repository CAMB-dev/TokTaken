<script setup lang="ts">
import { Button } from '~/components/ui/button'
</script>

<template>
  <section
    class="flex flex-col items-center justify-center rounded-3xl border border-border/75 bg-card px-6 py-14 text-center shadow-2xs"
  >
    <div
      class="flex size-16 items-center justify-center rounded-full bg-nav-purple text-nav-purple-foreground"
    >
      <GoogleIcon name="insights" :size="32" />
    </div>
    <h2 class="mt-5 text-lg font-medium text-foreground">
      尚未收到个人 Token 遥测记录
    </h2>
    <p class="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
      请先在「设备与密钥」中注册你的电脑、服务器或开发容器并创建专属设备密钥，接入 Agent Harness 后这里将实时呈现 Token 趋势、缓存命中与模型分布。
    </p>
    <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
      <Button as-child class="rounded-full px-5">
        <NuxtLink to="/devices">
          <GoogleIcon name="badge" :size="18" />
          <span>前往设备与密钥</span>
        </NuxtLink>
      </Button>
    </div>
  </section>
</template>
