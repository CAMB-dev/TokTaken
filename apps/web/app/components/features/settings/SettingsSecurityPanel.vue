<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { computed } from 'vue'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const emit = defineEmits<{
  close: []
}>()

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

const displayName = computed(() => user.value?.displayName ?? 'TokTaken 用户')
const contact = computed(() => user.value?.email ?? user.value?.phoneNumber ?? '—')

function handleLogout() {
  emit('close')
  logout()
}
</script>

<template>
  <div class="space-y-5">
    <SettingsGroup title="当前账号">
      <SettingsRow :title="displayName" :description="contact">
        <template #leading>
          <EntityAvatar
            size="md"
            :name="displayName"
            :initials="user?.initials ?? 'TT'"
            :src="user?.avatarUrl"
          />
        </template>
        <template #trailing>
          <StatusBadge tone="success" label="当前会话" />
        </template>
      </SettingsRow>

      <SettingsRow
        title="退出当前会话"
        description="退出后需通过已绑定的登录方式重新验证进入。"
      >
        <template #trailing>
          <button
            type="button"
            class="ds-btn ds-btn--text ds-btn--sm ds-btn--error"
            :disabled="isLoggingOut"
            @click="handleLogout"
          >
            <GoogleIcon name="logout" :size="18" />
            <span>{{ isLoggingOut ? '正在退出…' : '退出登录' }}</span>
          </button>
        </template>
      </SettingsRow>
    </SettingsGroup>

    <SettingsGroup title="登录方式">
      <SecurityIdentityItem
        v-for="provider in supportedProviders"
        :key="provider"
        :provider="provider"
        :identity="identityByProvider.get(provider) ?? null"
      />
    </SettingsGroup>
  </div>
</template>
