<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { computed } from 'vue'
import { formatZhDateTime } from '~/lib/organization-utils'

const props = defineProps<{
  provider: OAuthProviderName
  identity: LinkedIdentitySummary | null
}>()

const accountDetail = computed(() => {
  const identity = props.identity
  if (!identity) return '—'
  return (
    identity.email ??
    identity.phoneNumber ??
    identity.displayName ??
    identity.providerAccountId
  )
})

const lastLoginLabel = computed(
  () => formatZhDateTime(props.identity?.lastLoginAt ?? props.identity?.connectedAt) ?? '—'
)
</script>

<template>
  <tr>
    <td>
      <span class="ds-cell-main flex items-center gap-3">
        <GithubMark v-if="provider === 'github'" />
        <GoogleIcon v-else name="smartphone" :size="20" />
        {{ provider === 'github' ? 'GitHub' : '手机号' }}
      </span>
    </td>
    <td>{{ accountDetail }}</td>
    <td class="ds-num">{{ lastLoginLabel }}</td>
    <td>
      <StatusBadge v-if="identity" tone="success" label="已绑定" />
      <StatusBadge v-else label="未绑定" />
    </td>
  </tr>
</template>
