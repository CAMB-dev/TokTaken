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
  <section class="ds-card w-full max-w-[448px] p-8 sm:p-10" aria-busy="true">
    <TokTakenLogoMark size="lg" />
    <h1 class="ds-headline-s mt-6">{{ statusHeading }}</h1>
    <p class="ds-caption mt-1">完成后会自动跳转</p>
    <SpinnerIcon :size="24" class="mt-8 text-primary" />
    <div class="mt-6">
      <NuxtLink to="/login" class="ds-btn ds-btn--text -ml-3">
        <GoogleIcon name="arrow_back" :size="18" />
        返回登录页
      </NuxtLink>
    </div>
  </section>
</template>
