<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { computed } from 'vue'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const open = defineModel<boolean>('open', { required: true })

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
  open.value = false
  logout()
}
</script>

<template>
  <AppDialog v-model:open="open" title="安全性与登录">
    <template #description>
      查看当前登录会话与已绑定的登录方式。
    </template>

    <div class="mt-5 space-y-5">
      <div
        class="flex items-center justify-between gap-3 rounded-[16px] bg-(--md-sys-color-surface-container-low) p-4"
      >
        <div class="flex min-w-0 items-center gap-3">
          <EntityAvatar
            size="lg"
            :name="displayName"
            :initials="user?.initials ?? 'TT'"
            :src="user?.avatarUrl"
          />
          <div class="min-w-0">
            <p class="ds-title-s truncate">{{ displayName }}</p>
            <p class="ds-micro truncate text-muted-foreground">{{ contact }}</p>
          </div>
        </div>
        <StatusBadge class="shrink-0" tone="success" label="当前会话" />
      </div>

      <div class="space-y-2.5">
        <p class="ds-title-s text-foreground">登录方式</p>
        <div class="space-y-2">
          <SecurityIdentityItem
            v-for="provider in supportedProviders"
            :key="provider"
            :provider="provider"
            :identity="identityByProvider.get(provider) ?? null"
          />
        </div>
      </div>

      <div class="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          class="ds-btn ds-btn--text ds-btn--error"
          :disabled="isLoggingOut"
          @click="handleLogout"
        >
          <GoogleIcon name="logout" :size="18" />
          {{ isLoggingOut ? '正在退出…' : '退出登录' }}
        </button>

        <button type="button" class="ds-btn ds-btn--filled" @click="open = false">
          关闭
        </button>
      </div>
    </div>
  </AppDialog>
</template>
