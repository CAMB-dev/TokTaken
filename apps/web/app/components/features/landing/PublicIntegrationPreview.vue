<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import { Button } from '~/components/ui/button'

const steps = [
  {
    step: '01',
    title: '第三方无密码登录',
    detail: '通过 GitHub 或手机号 (Logto) 快速进入个人控制台，自动初始化个人空间。',
  },
  {
    step: '02',
    title: '注册设备并获取设备密钥',
    detail: '为每台电脑、Mac、服务器或虚拟机创建设备，复制一次性设备密钥配置到本机环境。',
  },
  {
    step: '03',
    title: '按设备归因实时上报分析',
    detail: '机内各 Agent Harness 携带设备密钥按轮次或请求上报，控制台按设备、模型与空间实时透视。',
  },
] as const
</script>

<template>
  <section id="integration" class="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 lg:px-8">
    <div class="rounded-3xl border border-border/75 bg-card p-7 shadow-2xs sm:p-10">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="text-xl font-semibold tracking-tight text-foreground">三步接入 TokTaken</h2>
          <p class="mt-1.5 text-sm text-muted-foreground">
            无需繁琐配置，登录控制台即可开始规划您的个人与组织遥测管线。
          </p>
        </div>
        <Button as-child variant="outline" class="w-fit rounded-full">
          <NuxtLink to="/login">
            <span>前往登录</span>
            <ArrowRight class="size-4" />
          </NuxtLink>
        </Button>
      </div>

      <div class="mt-7 grid gap-4 md:grid-cols-3">
        <div
          v-for="item in steps"
          :key="item.step"
          class="rounded-2xl border border-border/70 bg-background/70 p-5"
        >
          <span class="font-mono text-xs font-semibold text-primary">STEP {{ item.step }}</span>
          <h3 class="mt-2 text-base font-medium text-foreground">{{ item.title }}</h3>
          <p class="mt-1.5 text-xs leading-relaxed text-muted-foreground">{{ item.detail }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
