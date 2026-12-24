<script setup lang="ts">
import { ArrowRight, MonitorSmartphone } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

const supportedKinds = ['桌面电脑', 'Mac', '服务器', '虚拟机'] as const
</script>

<template>
  <SectionPanel
    title="设备与设备密钥"
    description="将您的每台工作机器注册为独立设备并签发专属密钥，机内安装的 Agent Harness 上报时自动按设备归因。"
  >
    <div class="space-y-4">
      <div class="flex items-start gap-3 rounded-2xl border border-border/75 bg-background/70 p-3.5">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-nav-emerald text-nav-emerald-foreground">
          <MonitorSmartphone class="size-5" />
        </span>
        <div class="space-y-2">
          <p class="text-xs leading-relaxed text-muted-foreground">
            每台设备拥有独立的一次性明文密钥，支持随时轮换或吊销，同时原生绑定个人或组织空间。
          </p>
          <div class="flex flex-wrap gap-1.5">
            <Badge
              v-for="kind in supportedKinds"
              :key="kind"
              variant="secondary"
              class="rounded-full text-[11px]"
            >
              {{ kind }}
            </Badge>
          </div>
        </div>
      </div>

      <div class="flex justify-end">
        <Button as-child variant="outline" size="sm" class="rounded-full">
          <NuxtLink to="/devices">
            <span>管理设备与密钥</span>
            <ArrowRight class="size-3.5" />
          </NuxtLink>
        </Button>
      </div>
    </div>
  </SectionPanel>
</template>
