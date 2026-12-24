<script setup lang="ts">
import type { OAuthProviderName } from '@toktaken/shared'
import { computed, onMounted, ref } from 'vue'
import { useOAuthCallbackMutation } from '~/composables/mutations/useOAuthCallbackMutation'

const route = useRoute()
const { mutateAsync: completeOAuthCallback } = useOAuthCallbackMutation()
const hasTriggered = ref(false)

function readSingleQuery(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) return value
  if (Array.isArray(value) && typeof value[0] === 'string' && value[0].length > 0) {
    return value[0]
  }
  return undefined
}

function isSupportedProvider(value: string): value is OAuthProviderName {
  return value === 'github' || value === 'logto'
}

function sanitizeNextPath(nextPath?: string): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/'
  }
  return nextPath
}

function extractErrorCode(err: unknown, fallbackError?: string): string {
  const apiCode = (err as { data?: { error?: { code?: unknown } } } | null)?.data?.error?.code
  if (typeof apiCode === 'string' && apiCode.length > 0) {
    return apiCode
  }
  return fallbackError || 'E_OAUTH_CALLBACK_FAILED'
}

const rawProvider = computed(() => {
  const param = route.params.provider
  return typeof param === 'string' ? param : Array.isArray(param) ? (param[0] ?? '') : ''
})

const statusHeading = computed(() => {
  if (rawProvider.value === 'github') return '正在完成 GitHub 登录验证…'
  if (rawProvider.value === 'logto') return '正在完成手机号登录验证…'
  return '正在完成第三方登录验证…'
})

onMounted(async () => {
  if (hasTriggered.value) return
  hasTriggered.value = true

  const provider = rawProvider.value
  if (!isSupportedProvider(provider)) {
    await navigateTo({
      path: '/login',
      query: { error: 'E_OAUTH_PROVIDER_NOT_FOUND', provider },
      replace: true,
    })
    return
  }

  const upstreamError = readSingleQuery(route.query.error)
  const payload = {
    code: readSingleQuery(route.query.code),
    state: readSingleQuery(route.query.state),
    error: upstreamError,
    errorDescription: readSingleQuery(route.query.error_description),
  }

  try {
    const result = await completeOAuthCallback({ provider, payload })
    await navigateTo(sanitizeNextPath(result.nextPath), { replace: true })
  } catch (err) {
    const errorCode = extractErrorCode(err, upstreamError)
    await navigateTo({
      path: '/login',
      query: { error: errorCode, provider },
      replace: true,
    })
  }
})
</script>

<template>
  <section
    class="w-full max-w-[420px] rounded-3xl border border-border/80 bg-card px-7 py-9 shadow-sm sm:px-9"
  >
    <div class="flex flex-col items-center text-center">
      <TokTakenLogoMark size="lg" />
      <div class="mt-6 flex items-center justify-center gap-2.5 text-primary">
        <GoogleIcon name="progress_activity" :size="22" class="animate-spin" />
        <h1 class="text-lg font-semibold tracking-tight text-foreground">{{ statusHeading }}</h1>
      </div>
      <p class="mt-2.5 text-sm leading-relaxed text-muted-foreground">
        正在与 TokTaken 服务端交换安全凭证并建立加密会话，请稍候片刻。
      </p>
    </div>

    <div
      class="mt-8 flex items-center justify-between border-t border-border/70 pt-5 text-xs text-muted-foreground"
    >
      <NuxtLink
        to="/login"
        class="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <GoogleIcon name="arrow_back" :size="16" />
        <span>返回登录页</span>
      </NuxtLink>

      <span class="inline-flex items-center gap-1">
        <GoogleIcon name="verified_user" :size="15" class="text-primary" />
        <span>OAuth 安全校验中</span>
      </span>
    </div>
  </section>
</template>
