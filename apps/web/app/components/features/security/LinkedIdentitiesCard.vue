<script setup lang="ts">
import type { LinkedIdentitySummary, OAuthProviderName } from '@toktaken/shared'
import { LogOut, ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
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
  <div class="space-y-5">
    <SectionPanel
      title="已绑定的第三方登录方式"
      description="TokTaken 全程采用无密码 OAuth / OIDC 身份验证，您无需设置或记忆本地密码。"
    >
      <div class="space-y-3">
        <LinkedIdentityRow
          v-for="provider in supportedProviders"
          :key="provider"
          :provider="provider"
          :identity="identityByProvider.get(provider) ?? null"
        />
      </div>
    </SectionPanel>

    <SectionPanel
      title="当前会话与登出"
      description="您的浏览器会话受 HttpOnly Cookie 保护。若在公共设备上使用完毕，请安全退出登录。"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-3 text-xs text-muted-foreground">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-nav-sky text-nav-sky-foreground">
            <ShieldCheck class="size-4" />
          </span>
          <p class="leading-relaxed">
            当前登录身份为 <strong class="font-medium text-foreground">{{ user?.displayName ?? 'TokTaken 用户' }}</strong>，退出后将立即撤销服务端会话并返回未登录首页。
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          class="w-fit shrink-0 rounded-full text-destructive hover:text-destructive"
          :disabled="isLoggingOut"
          @click="logout()"
        >
          <LogOut class="size-4" />
          <span>{{ isLoggingOut ? '正在退出…' : '退出当前登录' }}</span>
        </Button>
      </div>
    </SectionPanel>
  </div>
</template>
