<script setup lang="ts">
import type { AuthProviderDescriptor } from '@toktaken/shared'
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
const isFromShare = computed(() => route.query.from === 'share')
const referralSlug = computed(() =>
  typeof route.query.ref === 'string' && route.query.ref.trim() ? route.query.ref.trim() : null
)

function handleSelectProvider(provider: AuthProviderDescriptor) {
  startOAuthLogin(provider, nextPath.value)
}
</script>

<template>
  <section class="ds-card w-full max-w-[448px] p-8 sm:p-10">
    <TokTakenLogoMark size="lg" />
    <h1 class="ds-h1 mt-6">{{ isFromShare ? '加入 TokTaken' : '登录 TokTaken' }}</h1>
    <p class="ds-caption mt-1">
      {{ isFromShare ? '免密码快速注册，开启你的 AI Token 统计与公开名片' : '选择一种方式继续' }}
    </p>

    <div
      v-if="isFromShare"
      class="mt-5 flex items-start gap-2.5 rounded-[14px] bg-(--md-sys-color-primary-container)/65 px-3.5 py-3 text-[13px] leading-relaxed text-(--md-sys-color-on-primary-container)"
    >
      <GoogleIcon name="auto_awesome" :size="18" :filled="true" class="mt-0.5 shrink-0" />
      <span>
        {{
          referralSlug
            ? `来自 @${referralSlug} 的公开主页分享。登录后即可接入设备，生成你的专属 2:3 分享图。`
            : '登录后即可接入设备，追踪多工具 Token 消耗并生成专属 2:3 分享图。'
        }}
      </span>
    </div>

    <div class="mt-8 space-y-4">
      <LoginErrorAlert :error-code="errorCode" :provider="errorProvider" />
      <InlineAlert v-if="isError" tone="warning">
        暂时连接不上认证服务，登录可能失败。
      </InlineAlert>

      <div class="ds-list">
        <OAuthProviderButton
          v-for="provider in providers"
          :key="provider.id"
          :provider="provider"
          :loading="redirectingProvider === provider.id"
          :disabled="Boolean(redirectingProvider && redirectingProvider !== provider.id)"
          @select="handleSelectProvider"
        />
      </div>
    </div>

    <NuxtLink to="/" class="ds-btn ds-btn--text mt-6 -ml-3">
      <GoogleIcon name="arrow_back" :size="18" />
      返回首页
    </NuxtLink>
  </section>
</template>
