<script setup lang="ts">
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScopeLabel } = useWorkspaceScope()

const steps = [
  { title: '注册设备', detail: '给机器起个名字，选择归属的个人或组织空间。' },
  { title: '复制设备密钥', detail: '密钥只在创建或轮换时显示一次。' },
  { title: '配置 Harness', detail: '把密钥写入本机配置，机内所有 Harness 共用。' },
] as const
</script>

<template>
  <div class="space-y-10">
    <div class="grid gap-5 @min-[1100px]/page:grid-cols-12">
      <SectionPanel
        title="已注册设备"
        :description="activeScopeLabel"
        class="@min-[1100px]/page:col-span-8"
      >
        <EmptyState
          icon="devices"
          title="还没有设备"
          description="设备注册功能即将上线，上线后可以在这里添加设备并获取密钥。"
        >
          <button type="button" class="ds-btn ds-btn--filled" disabled>
            <GoogleIcon name="add" :size="18" />
            注册设备
          </button>
        </EmptyState>
      </SectionPanel>
      <SectionPanel title="接入步骤" class="@min-[1100px]/page:col-span-4">
        <StepList :steps="steps" vertical />
      </SectionPanel>
    </div>
    <DeviceKindList />
  </div>
</template>
