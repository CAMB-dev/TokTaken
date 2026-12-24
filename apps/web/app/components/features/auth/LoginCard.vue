<script setup lang="ts">
import type { AuthProviderDescriptor } from '@toktaken/shared'
import { ArrowLeft, ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import { useOAuthRedirect } from '~/composables/mutations/useOAuthRedirect'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const route = useRoute()
const { providers, isError } = useAuthSessionQuery()
const { redirectingProvider, startOAuthLogin } = useOAuthRedirect()

const errorCode = computed(() =>
  typeof route.query.error === 'string' ? route.query.error : null
)

const errorProvider = computed(() =>
  typeof route.query.provider === 'string' ? route.query.provider : null
)

const nextPath = computed(() => (typeof route.query.next === 'string' ? route.query.next : '/'))

function handleSelectProvider(provider: AuthProviderDescriptor) {
  startOAuthLogin(provider, nextPath.value)
}
</script>

<template>
  <section
    class="w-full max-w-[420px] rounded-3xl border border-border/80 bg-card px-7 py-9 shadow-sm sm:px-9"
  >
    <div class="flex flex-col items-center text-center">
      <TokTakenLogoMark size="lg" />
      <h1 class="mt-5 text-2xl font-semibold tracking-tight text-foreground">登录 TokTaken</h1>
      <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
        仅支持受信任的第三方无密码登录，一键进入个人与组织 Token 控制台。
      </p>
    </div>

    <div class="mt-6 space-y-3">
      <LoginErrorAlert :error-code="errorCode" :provider="errorProvider" />

      <div
        v-if="isError"
        class="rounded-2xl border border-border/80 bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground"
      >
        当前未能连接到后端认证服务，以下为默认第三方登录入口。
      </div>

      <OAuthProviderButton
        v-for="provider in providers"
        :key="provider.id"
        :provider="provider"
        :loading="redirectingProvider === provider.id"
        :disabled="Boolean(redirectingProvider && redirectingProvider !== provider.id)"
        @select="handleSelectProvider"
      />
    </div>

    <div
      class="mt-7 flex items-center justify-between border-t border-border/70 pt-5 text-xs text-muted-foreground"
    >
      <NuxtLink
        to="/"
        class="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft class="size-3.5" />
        <span>返回首页</span>
      </NuxtLink>

      <span class="inline-flex items-center gap-1">
        <ShieldCheck class="size-3.5 text-primary" />
        <span>HttpOnly 会话保护</span>
      </span>
    </div>
  </section>
</template>
