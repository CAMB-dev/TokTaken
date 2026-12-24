<script setup lang="ts">
import type { DeviceKind } from '@toktaken/shared'
import type { Component } from 'vue'
import { Box, Cpu, Laptop, Monitor, Server } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'

interface DeviceKindMeta {
  kind: DeviceKind
  label: string
  description: string
  icon: Component
}

const deviceKinds: DeviceKindMeta[] = [
  {
    kind: 'desktop',
    label: '电脑',
    description: 'Windows / Linux 桌面开发机与本地编码工作站。',
    icon: Monitor,
  },
  {
    kind: 'mac',
    label: 'Mac',
    description: 'MacBook Pro / Mac Studio 等 macOS 开发终端。',
    icon: Laptop,
  },
  {
    kind: 'server',
    label: '服务器',
    description: '物理主机、云服务器或持续运行的 Agent 计算节点。',
    icon: Server,
  },
  {
    kind: 'vm',
    label: '虚拟机',
    description: '沙箱虚机、CI Runner 或隔离的云端开发环境。',
    icon: Box,
  },
  {
    kind: 'other',
    label: '其他',
    description: '容器实例、边缘设备或自定义运行环境。',
    icon: Cpu,
  },
]
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
    <div
      v-for="item in deviceKinds"
      :key="item.kind"
      class="flex flex-col justify-between gap-3 rounded-2xl border border-border/75 bg-background/60 p-4"
    >
      <div class="flex items-center justify-between gap-2">
        <span class="flex size-9 items-center justify-center rounded-full bg-nav-emerald text-nav-emerald-foreground">
          <component :is="item.icon" class="size-4" />
        </span>
        <Badge variant="secondary" class="rounded-full font-mono text-[11px]">
          {{ item.kind }}
        </Badge>
      </div>
      <div class="space-y-0.5">
        <p class="text-sm font-medium text-foreground">{{ item.label }}</p>
        <p class="text-xs leading-relaxed text-muted-foreground">{{ item.description }}</p>
      </div>
    </div>
  </div>
</template>
