<script setup lang="ts">
import type { AuthProviderDescriptor } from '@toktaken/shared'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    provider: AuthProviderDescriptor
    loading?: boolean
    disabled?: boolean
  }>(),
  {
    loading: false,
    disabled: false,
  }
)

const emit = defineEmits<{
  select: [provider: AuthProviderDescriptor]
}>()

const displayTitle = computed(() => {
  if (props.provider.id === 'github') return '使用 GitHub 登录'
  if (props.provider.id === 'logto') return '手机号登录'
  return props.provider.label
})

const displaySubtitle = computed(() => {
  if (!props.provider.enabled) return '服务端尚未启用此登录通道'
  if (props.provider.id === 'github') return '适合开发者与组织协作成员'
  if (props.provider.id === 'logto') return '通过 Logto 短信验证码快速登录'
  return props.provider.description
})

const isInteractive = computed(() => props.provider.enabled && !props.disabled && !props.loading)
</script>

<template>
  <button
    type="button"
    class="ds-list__item bg-background disabled:cursor-not-allowed disabled:opacity-60"
    :disabled="!isInteractive"
    @click="emit('select', provider)"
  >
    <span class="ds-list__lead text-foreground">
      <GithubMark v-if="provider.id === 'github'" />
      <GoogleIcon v-else name="smartphone" :size="20" />
    </span>
    <span class="ds-list__body">
      <span class="ds-title-s block truncate">{{ displayTitle }}</span>
      <span class="ds-micro block truncate">{{ displaySubtitle }}</span>
    </span>
    <SpinnerIcon v-if="loading" :size="20" class="text-primary" />
    <GoogleIcon
      v-else-if="provider.enabled"
      name="chevron_right"
      :size="20"
      class="text-muted-foreground"
    />
    <span v-else class="ds-tag">未配置</span>
  </button>
</template>
