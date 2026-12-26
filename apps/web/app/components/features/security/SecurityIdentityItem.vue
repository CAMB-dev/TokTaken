<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { computed } from 'vue'
import { formatZhDateTime } from '~/lib/organization-utils'

const props = defineProps<{
  provider: OAuthProviderName
  identity: LinkedIdentitySummary | null
}>()

const providerLabel = computed(() => (props.provider === 'github' ? 'GitHub' : '手机号'))

const accountDetail = computed(() => {
  const identity = props.identity
  if (!identity) return '尚未绑定该登录方式'
  return (
    identity.email ??
    identity.phoneNumber ??
    identity.displayName ??
    identity.providerAccountId
  )
})

const lastLoginLabel = computed(() => {
  const formatted = formatZhDateTime(props.identity?.lastLoginAt ?? props.identity?.connectedAt)
  return formatted ? `最近登录 ${formatted}` : null
})
</script>

<template>
  <div
    class="flex items-center justify-between gap-3 rounded-[14px] bg-(--md-sys-color-surface-container) px-3.5 py-3"
  >
    <div class="flex min-w-0 items-center gap-3">
      <span
        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-foreground"
        aria-hidden="true"
      >
        <GithubMark v-if="provider === 'github'" />
        <GoogleIcon v-else name="smartphone" :size="20" />
      </span>
      <div class="min-w-0">
        <p class="ds-title-s truncate">{{ providerLabel }}</p>
        <p class="ds-micro truncate text-muted-foreground" :title="accountDetail">
          {{ accountDetail }}
        </p>
        <p v-if="lastLoginLabel" class="ds-micro ds-num truncate text-(--md-sys-color-outline)">
          {{ lastLoginLabel }}
        </p>
      </div>
    </div>

    <StatusBadge v-if="identity" class="shrink-0" tone="success" label="已绑定" />
    <StatusBadge v-else class="shrink-0" label="未绑定" />
  </div>
</template>
