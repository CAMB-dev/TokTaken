<script setup lang="ts">
import type { OrganizationInvitationStatus } from '@toktaken/shared'
import { computed } from 'vue'

const props = defineProps<{
  status: Exclude<OrganizationInvitationStatus, 'valid'>
  customMessage?: string | null
}>()

const content = computed(() => {
  switch (props.status) {
    case 'expired':
      return {
        icon: 'schedule',
        title: '邀请链接已过期',
        description:
          props.customMessage ?? '请联系组织管理员获取新的链接。',
      }
    case 'revoked':
      return {
        icon: 'cancel',
        title: '邀请链接已失效',
        description:
          props.customMessage ?? '管理员已重置或撤销这个链接，请向对方索取新的链接。',
      }
    default:
      return {
        icon: 'link_off',
        title: '邀请链接无效',
        description:
          props.customMessage ?? '请检查链接是否完整，或向邀请人确认。',
      }
  }
})
</script>

<template>
  <EmptyState :icon="content.icon" :title="content.title" :description="content.description">
    <NuxtLink to="/" class="ds-btn ds-btn--tonal">返回首页</NuxtLink>
  </EmptyState>
</template>
