<script setup lang="ts">
import { Activity, Building2, Database } from '@lucide/vue'
import type { FeatureBadgeTone } from './PublicFeatureCard.vue'

const features: Array<{
  title: string
  description: string
  tag: string
  icon: typeof Activity
  tone: FeatureBadgeTone
}> = [
  {
    title: '双粒度实时 Harness 上报',
    description:
      '同时原生支持单次 LLM API 调用（request）与完整 Agent 对话轮次（turn）两种上报粒度，批量写入低延迟聚合输入、输出与缓存 Token。',
    tag: 'Turn + Request',
    icon: Activity,
    tone: 'blue',
  },
  {
    title: '个人与组织空间 + 独立设备密钥',
    description:
      '清晰隔离个人统计视图与多成员组织分析空间；为每台电脑、Mac、服务器或虚拟机注册独立设备并生成专属设备密钥，自动按 deviceId 精准归因。',
    tag: 'Scope + Device Key',
    icon: Building2,
    tone: 'emerald',
  },
  {
    title: '可插拔 PG → Apache Doris 底座',
    description:
      '控制面稳定运行于 PostgreSQL，高频时序分析面通过统一存储契约解耦：起步轻量部署 TimescaleDB，规模增长后无感切换 Apache Doris。',
    tag: 'OLAP Ready',
    icon: Database,
    tone: 'amber',
  },
]
</script>

<template>
  <section id="capabilities" class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
    <div class="mb-8 text-center">
      <h2 class="text-2xl font-semibold tracking-tight text-foreground">为大规模 Token 观测而设计</h2>
      <p class="mt-2 text-sm text-muted-foreground">
        从单人开发到跨团队 Agent 集群，保持统一的数据契约与极简的控制台体验。
      </p>
    </div>

    <div class="grid gap-5 md:grid-cols-3">
      <PublicFeatureCard
        v-for="item in features"
        :key="item.title"
        :title="item.title"
        :description="item.description"
        :tag="item.tag"
        :icon="item.icon"
        :tone="item.tone"
      />
    </div>
  </section>
</template>
