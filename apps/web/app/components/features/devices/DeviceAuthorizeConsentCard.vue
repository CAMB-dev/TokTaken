<script setup lang="ts">
import type { ApproveDeviceAuthSessionResponse, DeviceKind } from '@toktaken/shared'
import { computed, ref, watch } from 'vue'
import {
  useApproveDeviceAuthMutation,
  useDenyDeviceAuthMutation,
} from '~/composables/mutations/useDeviceAuthMutations'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useDeviceAuthSessionQuery } from '~/composables/queries/useDeviceAuthSessionQuery'
import { formatDeviceError } from '~/lib/device-utils'
import { extractApiErrorCode } from '~/lib/organization-utils'

const props = defineProps<{ token: string }>()

const deviceName = ref('')
const deviceKind = ref<DeviceKind>('desktop')
const formInitialized = ref(false)
const nameError = ref<string | null>(null)
const actionError = ref<string | null>(null)
const approvedResult = ref<ApproveDeviceAuthSessionResponse | null>(null)
const deniedLocally = ref(false)
const formRef = ref<{ focusNameInput: () => void } | null>(null)

const { data: preview, isPending: isPreviewPending, isError: isPreviewError, error: previewError } =
  useDeviceAuthSessionQuery(() => props.token)
const { isAuthenticated, isPending: isSessionPending, data: sessionData, isError: isSessionError } =
  useAuthSessionQuery()
const { mutateAsync: approveSession, isPending: isApproving } = useApproveDeviceAuthMutation()
const { mutateAsync: denySession, isPending: isDenying } = useDenyDeviceAuthMutation()

watch(
  preview,
  (value) => {
    if (!value || formInitialized.value) return
    deviceName.value = value.suggestedName ?? ''
    deviceKind.value = value.suggestedKind ?? 'desktop'
    formInitialized.value = true
  },
  { immediate: true }
)

const isLoading = computed(
  () =>
    isPreviewPending.value ||
    (isSessionPending.value && !sessionData.value && !isSessionError.value)
)
const isBusy = computed(() => isApproving.value || isDenying.value)

const fallbackStatus = computed<'expired' | 'denied' | 'exchanged' | 'approved' | 'invalid' | null>(
  () => {
    if (approvedResult.value) return null
    if (deniedLocally.value) return 'denied'
    if (isPreviewError.value) {
      const code = extractApiErrorCode(previewError.value)
      if (code === 'E_DEVICE_AUTH_SESSION_EXPIRED') return 'expired'
      if (code === 'E_DEVICE_AUTH_SESSION_DENIED') return 'denied'
      if (code === 'E_DEVICE_AUTH_SESSION_ALREADY_EXCHANGED') return 'exchanged'
      if (code === 'E_DEVICE_AUTH_SESSION_ALREADY_APPROVED') return 'approved'
      return 'invalid'
    }
    if (!preview.value) return 'invalid'
    return preview.value.status === 'pending' ? null : preview.value.status
  }
)

const loginRedirectLocation = computed(() => ({
  path: '/login',
  query: { next: `/authorize/device/${props.token}` },
}))

async function handleApprove() {
  actionError.value = null
  const trimmedName = deviceName.value.trim()
  if (!trimmedName) {
    nameError.value = '请填写设备名称'
    formRef.value?.focusNameInput()
    return
  }
  nameError.value = null

  try {
    approvedResult.value = await approveSession({
      token: props.token,
      payload: { name: trimmedName, kind: deviceKind.value },
    })
  } catch (err) {
    actionError.value = formatDeviceError(err, '授权失败，请稍后重试')
  }
}

async function handleDeny() {
  actionError.value = null
  try {
    await denySession(props.token)
    deniedLocally.value = true
  } catch (err) {
    actionError.value = formatDeviceError(err, '拒绝授权失败，请稍后重试')
  }
}
</script>

<template>
  <section class="ds-card w-full max-w-[448px] p-8 sm:p-10">
    <div v-if="isLoading" class="space-y-4" aria-busy="true">
      <div class="ds-skeleton size-12 rounded-full" />
      <div class="ds-skeleton h-9 w-48" />
      <div class="ds-skeleton h-5 w-64" />
      <div class="ds-skeleton mt-8 h-10 rounded-full" />
    </div>

    <DeviceAuthorizeCodePanel v-else-if="approvedResult" :result="approvedResult" />

    <DeviceAuthorizeStatusFallback
      v-else-if="fallbackStatus"
      :status="fallbackStatus"
      :device-name="preview?.deviceName"
      :custom-message="isPreviewError ? formatDeviceError(previewError) : null"
    />

    <div v-else>
      <TokTakenLogoMark size="lg" />
      <h1 class="ds-h1 mt-6">授权新设备</h1>
      <p class="ds-caption mt-1">
        确认后将创建一台新设备，并将专属上报凭证自动下发至发起请求的命令行终端。
      </p>

      <InlineAlert v-if="actionError" class="mt-5">{{ actionError }}</InlineAlert>

      <DeviceAuthorizeForm
        v-if="isAuthenticated"
        ref="formRef"
        v-model:device-name="deviceName"
        v-model:device-kind="deviceKind"
        :name-error="nameError"
        :busy="isBusy"
        :approving="isApproving"
        @approve="handleApprove"
        @deny="handleDeny"
        @clear-name-error="nameError = null"
      />

      <div v-else class="mt-8 flex flex-wrap justify-end gap-2">
        <NuxtLink to="/" class="ds-btn ds-btn--text">暂不授权</NuxtLink>
        <NuxtLink :to="loginRedirectLocation" class="ds-btn ds-btn--filled">
          登录并授权
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
