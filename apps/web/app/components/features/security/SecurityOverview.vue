<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { computed } from 'vue'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const { user } = useAuthSessionQuery()
const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation()

const supportedProviders: OAuthProviderName[] = ['github', 'logto']

const identityByProvider = computed(() => {
  const map = new Map<OAuthProviderName, LinkedIdentitySummary>()
  for (const identity of user.value?.identities ?? []) {
    map.set(identity.provider, identity)
  }
  return map
})
</script>

<template>
  <div class="grid items-start gap-5 @min-[1100px]/page:grid-cols-12">
    <SectionPanel title="登录方式" flush class="@min-[1100px]/page:col-span-8">
      <table class="ds-table ds-table--static">
        <thead>
          <tr>
            <th>方式</th>
            <th>账号</th>
            <th>最近登录</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <LinkedIdentityRow
            v-for="provider in supportedProviders"
            :key="provider"
            :provider="provider"
            :identity="identityByProvider.get(provider) ?? null"
          />
        </tbody>
      </table>
    </SectionPanel>

    <SectionPanel title="当前会话" class="@min-[1100px]/page:col-span-4">
      <div class="flex items-center gap-3">
        <EntityAvatar
          size="lg"
          :name="user?.displayName ?? ''"
          :initials="user?.initials ?? 'TT'"
          :src="user?.avatarUrl"
        />
        <div class="min-w-0">
          <p class="ds-title-s truncate">{{ user?.displayName ?? '—' }}</p>
          <p class="ds-micro truncate">{{ user?.email ?? user?.phoneNumber ?? '—' }}</p>
        </div>
      </div>
      <button
        type="button"
        class="ds-btn ds-btn--outlined ds-btn--error mt-6 self-start"
        :disabled="isLoggingOut"
        @click="logout()"
      >
        <GoogleIcon name="logout" :size="18" />
        {{ isLoggingOut ? '正在退出…' : '退出登录' }}
      </button>
    </SectionPanel>
  </div>
</template>
