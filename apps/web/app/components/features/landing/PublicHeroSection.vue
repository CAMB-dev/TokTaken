<script setup lang="ts">
import { ArrowRight, Sparkles } from '@lucide/vue'
import { Button } from '~/components/ui/button'

const highlights = [
  '支持 Request / Turn 双粒度实时上报',
  '个人空间 & 组织级多维分析',
  'PostgreSQL / TimescaleDB → Apache Doris 可插拔底座',
] as const
</script>

<template>
  <section class="mx-auto max-w-5xl px-4 pt-16 pb-14 text-center sm:px-6 sm:pt-24 sm:pb-20 lg:px-8">
    <div
      class="mx-auto inline-flex items-center gap-2 rounded-full border border-border/80 bg-card px-4 py-1.5 text-xs font-medium text-muted-foreground shadow-2xs"
    >
      <Sparkles class="size-3.5 text-primary" />
      <span>面向多 Agent Harness 的中心化 LLM Token 统计平台</span>
    </div>

    <h1
      class="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.15]"
    >
      在一个清晰的控制台，
      <span class="text-primary">实时掌控每一次 Token 消耗</span>
    </h1>

    <p class="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
      TokTaken 为跨模型、跨项目与多 Agent Harness 提供统一的低延迟遥测采集与成本分析。
      支持单次请求与完整对话轮次粒度，原生面向个人与组织级协作，底层时序存储无缝平滑演进至 Apache Doris。
    </p>

    <div class="mt-9 flex flex-wrap items-center justify-center gap-3.5">
      <Button as-child size="lg" class="h-11 rounded-full px-7 text-sm font-medium">
        <NuxtLink to="/login">
          <span>立即登录控制台</span>
          <ArrowRight class="size-4" />
        </NuxtLink>
      </Button>
      <Button
        as-child
        variant="outline"
        size="lg"
        class="h-11 rounded-full bg-card px-6 text-sm font-medium"
      >
        <a href="#integration">查看接入指南</a>
      </Button>
    </div>

    <ul class="mx-auto mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-xs text-muted-foreground">
      <li v-for="item in highlights" :key="item" class="flex items-center gap-2">
        <span class="size-1.5 rounded-full bg-primary/80" />
        <span>{{ item }}</span>
      </li>
    </ul>
  </section>
</template>
