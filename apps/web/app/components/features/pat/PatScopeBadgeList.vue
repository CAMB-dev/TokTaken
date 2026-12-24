<script setup lang="ts">
import type { PatScope } from '@toktaken/shared'
import { Badge } from '~/components/ui/badge'

interface PatScopeMeta {
  scope: PatScope
  label: string
  description: string
  category: '写入' | '读取' | '管理'
}

const patScopes: PatScopeMeta[] = [
  {
    scope: 'telemetry:write',
    label: '遥测写入',
    description: '允许 Agent Harness 或 SDK 批量上报 per-request / per-turn Token 事件。',
    category: '写入',
  },
  {
    scope: 'telemetry:read',
    label: '明细读取',
    description: '允许查询原始或聚合后的 Token 明细与时间序列数据。',
    category: '读取',
  },
  {
    scope: 'analytics:read',
    label: '分析报表读取',
    description: '允许访问按模型、项目与 Harness 维度汇总的成本与用量统计接口。',
    category: '读取',
  },
  {
    scope: 'org:read',
    label: '组织元数据读取',
    description: '允许读取已授权组织的基础信息与成员空间配置。',
    category: '读取',
  },
  {
    scope: 'pat:manage',
    label: '令牌生命周期管理',
    description: '允许自动化轮换、查询与吊销个人或组织作用域内的 PAT。',
    category: '管理',
  },
]
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <div
      v-for="item in patScopes"
      :key="item.scope"
      class="flex flex-col justify-between gap-2 rounded-2xl border border-border/75 bg-background/60 p-4"
    >
      <div class="flex items-center justify-between gap-2">
        <code class="rounded-md bg-card px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
          {{ item.scope }}
        </code>
        <Badge variant="secondary" class="rounded-full text-[11px]">
          {{ item.category }}
        </Badge>
      </div>
      <div class="space-y-0.5">
        <p class="text-xs font-medium text-foreground">{{ item.label }}</p>
        <p class="text-xs leading-relaxed text-muted-foreground">{{ item.description }}</p>
      </div>
    </div>
  </div>
</template>
