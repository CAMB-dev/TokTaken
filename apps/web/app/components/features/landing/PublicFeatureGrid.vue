<script setup lang="ts">
import type { Tone } from '~/lib/tones'

const features: Array<{ title: string; description: string; icon: string; tone: Tone }> = [
  {
    title: '按请求或按轮次上报',
    description:
      '既能记录单次 LLM 请求，也能记录一整轮 Agent 对话。输入、输出、缓存读写和推理 Token 分开统计。',
    icon: 'monitoring',
    tone: 'blue',
  },
  {
    title: '每台设备一把密钥',
    description:
      '电脑、Mac、服务器和虚拟机各用各的密钥，用量自动归到对应设备。个人空间和组织空间的数据互相隔离。',
    icon: 'devices',
    tone: 'green',
  },
  {
    title: '存储可以随规模更换',
    description:
      '起步用 PostgreSQL 或 TimescaleDB 即可，数据量上来后可以切换到 Apache Doris，上报方式和控制台不变。',
    icon: 'database',
    tone: 'orange',
  },
]
</script>

<template>
  <section id="capabilities" class="scroll-mt-20 pt-6">
    <h2 class="ds-headline-m mb-5">核心能力</h2>
    <div class="grid gap-5 md:grid-cols-3">
      <PublicFeatureCard v-for="item in features" :key="item.title" v-bind="item" />
    </div>
  </section>
</template>
