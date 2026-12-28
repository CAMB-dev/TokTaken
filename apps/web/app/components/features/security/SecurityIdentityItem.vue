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
  <SettingsRow :title="providerLabel">
    <template #leading>
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-card text-foreground"
        aria-hidden="true"
      >
        <GithubMark v-if="provider === 'github'" />
        <GoogleIcon v-else name="smartphone" :size="20" />
      </span>
    </template>

    <template #description>
      <p class="ds-micro mt-0.5 truncate text-muted-foreground" :title="accountDetail">
        {{ accountDetail }}
      </p>
      <p v-if="lastLoginLabel" class="ds-micro ds-num truncate text-(--md-sys-color-outline)">
        {{ lastLoginLabel }}
      </p>
    </template>

    <template #trailing>
      <StatusBadge v-if="identity" tone="success" label="已绑定" />
      <StatusBadge v-else label="未绑定" />
    </template>
  </SettingsRow>
</template>
