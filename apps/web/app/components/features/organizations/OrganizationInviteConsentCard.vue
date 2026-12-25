<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAcceptInvitationMutation } from '~/composables/mutations/useAcceptInvitationMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useInvitationPreviewQuery } from '~/composables/queries/useInvitationPreviewQuery'
import {
  extractApiErrorCode,
  formatOrganizationError,
  getOrganizationMonogram,
  getOrganizationRoleLabel,
} from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

const props = defineProps<{ token: string }>()

const acceptError = ref<string | null>(null)
const { data: preview, isPending: isPreviewPending, isError: isPreviewError, error: previewError } =
  useInvitationPreviewQuery(() => props.token)
const { isAuthenticated, isPending: isSessionPending, data: sessionData, isError: isSessionError } =
  useAuthSessionQuery()
const { mutateAsync: acceptInvitation, isPending: isAccepting } = useAcceptInvitationMutation()

const isLoading = computed(
  () =>
    isPreviewPending.value ||
    (isSessionPending.value && !sessionData.value && !isSessionError.value)
)

const fallbackStatus = computed<'expired' | 'revoked' | 'invalid' | null>(() => {
  if (isPreviewError.value) {
    const code = extractApiErrorCode(previewError.value)
    if (code === 'E_ORGANIZATION_INVITATION_EXPIRED') return 'expired'
    if (code === 'E_ORGANIZATION_INVITATION_REVOKED') return 'revoked'
    return 'invalid'
  }
  if (!preview.value || preview.value.status !== 'valid' || !preview.value.organization) {
    return preview.value && preview.value.status !== 'valid' ? preview.value.status : 'invalid'
  }
  return null
})

const loginRedirectLocation = computed(() => ({
  path: '/login',
  query: { next: `/invites/${props.token}` },
}))

async function handleAccept() {
  acceptError.value = null
  try {
    const result = await acceptInvitation(props.token)
    await navigateTo(`/organizations/${result.organization.id}`, { replace: true })
  } catch (err) {
    acceptError.value = formatOrganizationError(err, '加入组织失败，请稍后重试')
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

    <InviteStatusFallback
      v-else-if="fallbackStatus"
      :status="fallbackStatus"
      :custom-message="isPreviewError ? formatOrganizationError(previewError) : null"
    />

    <div v-else-if="preview?.organization">
      <EntityAvatar
        size="lg"
        :name="preview.organization.name"
        :initials="getOrganizationMonogram(preview.organization.name)"
        :src="preview.organization.avatarUrl"
        :tone="toneForId(preview.organization.id)"
      />
      <h1 class="ds-h1 mt-6 break-words">加入「{{ preview.organization.name }}」</h1>

      <dl class="ds-kv mt-6">
        <dt>邀请人</dt>
        <dd class="truncate">{{ preview.inviter?.displayName ?? '组织管理员' }}</dd>
        <dt>组织标识</dt>
        <dd class="truncate">{{ preview.organization.slug }}</dd>
        <dt>成员</dt>
        <dd class="ds-num">{{ preview.organization.memberCount }} 位</dd>
        <dt>加入后角色</dt>
        <dd>{{ getOrganizationRoleLabel(preview.role) }}</dd>
      </dl>

      <InlineAlert v-if="acceptError" class="mt-6">{{ acceptError }}</InlineAlert>
      <InlineAlert v-else-if="isAuthenticated && preview.alreadyMember" tone="success" class="mt-6">
        你已经是该组织的成员
      </InlineAlert>

      <div class="mt-8 flex flex-wrap justify-end gap-2">
        <NuxtLink
          v-if="isAuthenticated && preview.alreadyMember"
          :to="`/organizations/${preview.organization.id}`"
          class="ds-btn ds-btn--filled"
        >
          前往组织
        </NuxtLink>
        <template v-else>
          <NuxtLink to="/" class="ds-btn ds-btn--text">暂不加入</NuxtLink>
          <button
            v-if="isAuthenticated"
            type="button"
            class="ds-btn ds-btn--filled"
            :disabled="isAccepting"
            @click="handleAccept"
          >
            <SpinnerIcon v-if="isAccepting" />
            {{ isAccepting ? '正在加入…' : '加入组织' }}
          </button>
          <NuxtLink v-else :to="loginRedirectLocation" class="ds-btn ds-btn--filled">登录并加入</NuxtLink>
        </template>
      </div>
    </div>
  </section>
</template>
