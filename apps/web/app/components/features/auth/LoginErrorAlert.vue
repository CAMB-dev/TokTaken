<script setup lang="ts">
import { AlertCircle } from '@lucide/vue'
import { computed } from 'vue'
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert'

const props = defineProps<{
  errorCode?: string | null
  provider?: string | null
}>()

const providerDisplayName = computed(() => {
  if (props.provider === 'github') return 'GitHub'
  if (props.provider === 'logto') return '手机号登录 (Logto)'
  return '第三方登录'
})

const errorContent = computed(() => {
  if (!props.errorCode) return null

  switch (props.errorCode) {
    case 'oauth_cancelled':
    case 'access_denied':
      return {
        title: '登录已取消',
        description: `您取消了 ${providerDisplayName.value} 授权流程，可以随时重新发起登录。`,
      }
    case 'oauth_state_mismatch':
    case 'invalid_state':
    case 'E_OAUTH_STATE_MISMATCH':
      return {
        title: '安全校验未通过',
        description: '登录状态已过期或校验不匹配，请重新点击登录按钮重试。',
      }
    case 'oauth_provider_not_configured':
    case 'E_OAUTH_PROVIDER_NOT_CONFIGURED':
    case 'E_OAUTH_PROVIDER_NOT_FOUND':
      return {
        title: '登录方式尚未配置',
        description: `${providerDisplayName.value} 的服务端环境变量尚未完成配置，请联系管理员或切换其他登录方式。`,
      }
    case 'oauth_exchange_failed':
    case 'oauth_profile_failed':
    case 'E_OAUTH_EXCHANGE_FAILED':
    case 'E_OAUTH_CALLBACK_FAILED':
    case 'E_OAUTH_REDIRECT_FAILED':
      return {
        title: '身份验证失败',
        description: `无法从 ${providerDisplayName.value} 完成授权凭证交换，请稍后再试。`,
      }
    default:
      return {
        title: '无法完成登录',
        description: `登录过程中发生异常（${props.errorCode}），请重试。`,
      }
  }
})
</script>

<template>
  <Alert v-if="errorContent" variant="destructive" class="rounded-2xl text-left">
    <AlertCircle class="size-4" />
    <AlertTitle>{{ errorContent.title }}</AlertTitle>
    <AlertDescription>{{ errorContent.description }}</AlertDescription>
  </Alert>
</template>
