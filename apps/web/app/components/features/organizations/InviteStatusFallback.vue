<script setup lang="ts">
import type { OrganizationInvitationStatus } from '@toktaken/shared'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'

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
          props.customMessage ?? '该组织邀请链接已超过有效期，请联系组织管理员重新生成并分享。',
      }
    case 'revoked':
      return {
        icon: 'cancel',
        title: '邀请链接已失效',
        description:
          props.customMessage ?? '该邀请链接已被组织管理员重置或撤销，请联系管理员获取最新链接。',
      }
    default:
      return {
        icon: 'link_off',
        title: '邀请链接无效',
        description:
          props.customMessage ?? '未找到对应的组织邀请，请检查链接是否完整或向邀请人重新确认。',
      }
  }
})
</script>

<template>
  <div class="flex flex-col items-center text-center">
    <span class="flex size-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
      <GoogleIcon :name="content.icon" :size="28" />
    </span>
    <h1 class="mt-5 text-xl font-medium tracking-tight text-foreground">{{ content.title }}</h1>
    <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
      {{ content.description }}
    </p>
    <Button as-child class="mt-7 rounded-full px-6">
      <NuxtLink to="/">返回首页</NuxtLink>
    </Button>
  </div>
</template>
