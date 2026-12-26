<script setup lang="ts">
import type { DeviceAuthSessionStatus } from '@toktaken/shared'
import { computed } from 'vue'

const props = defineProps<{
  status: Exclude<DeviceAuthSessionStatus, 'pending'> | 'invalid'
  deviceName?: string | null
  customMessage?: string | null
}>()

const content = computed(() => {
  switch (props.status) {
    case 'expired':
      return {
        icon: 'schedule',
        title: '授权链接已过期',
        description: props.customMessage ?? '请回到命令行终端重新发起授权以获取新链接。',
      }
    case 'denied':
      return {
        icon: 'cancel',
        title: '已拒绝此次设备授权',
        description: props.customMessage ?? '未创建任何设备或密钥，你可以安全关闭此页面。',
      }
    case 'exchanged':
      return {
        icon: 'check_circle',
        title: '设备授权已完成',
        description: props.deviceName
          ? `设备「${props.deviceName}」已完成密钥下发，可在设备列表中查看。`
          : '终端已换取本机设备密钥，你可以回到终端继续配置 Harness。',
      }
    case 'approved':
      return {
        icon: 'check_circle',
        title: '此次请求已授权',
        description: props.deviceName
          ? `已为「${props.deviceName}」生成一次性授权凭证；如尚未复制，请在终端重新发起授权。`
          : '授权凭证仅在确认瞬间展示一次，如需重新获取请在终端重新发起授权。',
      }
    default:
      return {
        icon: 'link_off',
        title: '授权链接无效',
        description: props.customMessage ?? '请检查终端输出的链接是否完整，或重新发起授权。',
      }
  }
})
</script>

<template>
  <EmptyState :icon="content.icon" :title="content.title" :description="content.description">
    <div class="flex flex-wrap justify-center gap-2">
      <NuxtLink v-if="status === 'exchanged' || status === 'approved'" to="/devices" class="ds-btn ds-btn--tonal">
        查看设备
      </NuxtLink>
      <NuxtLink to="/" class="ds-btn ds-btn--text">返回首页</NuxtLink>
    </div>
  </EmptyState>
</template>
