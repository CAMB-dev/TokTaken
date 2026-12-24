<script setup lang="ts">
import { MonitorSmartphone, Plus } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScopeLabel, isOrganizationScope } = useWorkspaceScope()

const workflowSteps = [
  {
    step: '01',
    title: '创建设备记录',
    detail: '为电脑、Mac、服务器或虚拟机命名并归属到个人或组织空间。',
  },
  {
    step: '02',
    title: '复制一次性设备密钥',
    detail: '创建或轮换时仅展示一次明文 deviceKey，服务端仅保存哈希与前缀。',
  },
  {
    step: '03',
    title: '配置到本机 Harness',
    detail: '将该密钥写入本机配置，机内所有 Harness 自动携带 deviceId 上报遥测。',
  },
] as const
</script>

<template>
  <div class="space-y-5">
    <SectionPanel
      title="已注册设备"
      :description="`当前作用域：${activeScopeLabel}（${isOrganizationScope ? '组织级归属' : '个人级归属'}）。每台设备均拥有独立密钥，支持按需轮换与即时吊销。`"
    >
      <div
        class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-6 py-10 text-center"
      >
        <span class="flex size-12 items-center justify-center rounded-full bg-nav-emerald text-nav-emerald-foreground">
          <MonitorSmartphone class="size-6" />
        </span>
        <h3 class="mt-4 text-base font-medium text-foreground">尚未注册任何设备</h3>
        <p class="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          设备模型、一次性密钥签发与轮换契约已在共享层就绪。后端设备管理接口接入后，即可在此一键注册设备并获取专属上报密钥。
        </p>
        <div class="mt-5 flex items-center gap-2">
          <Button variant="outline" size="sm" class="rounded-full" disabled>
            <Plus class="size-4" />
            <span>注册新设备</span>
          </Button>
          <Badge variant="secondary" class="rounded-full text-[11px]">即将接入 CRUD</Badge>
        </div>
      </div>

      <div class="mt-5 grid gap-3 md:grid-cols-3">
        <div
          v-for="item in workflowSteps"
          :key="item.step"
          class="rounded-2xl border border-border/70 bg-background/60 p-4"
        >
          <span class="font-mono text-[11px] font-semibold text-primary">STEP {{ item.step }}</span>
          <p class="mt-1.5 text-sm font-medium text-foreground">{{ item.title }}</p>
          <p class="mt-1 text-xs leading-relaxed text-muted-foreground">{{ item.detail }}</p>
        </div>
      </div>
    </SectionPanel>

    <SectionPanel
      title="支持的设备类型"
      description="按设备形态分类登记，方便在后续 Token 消耗分析中快速区分本地工作站、Mac 终端与云端服务器。"
    >
      <DeviceKindBadgeList />
    </SectionPanel>
  </div>
</template>
