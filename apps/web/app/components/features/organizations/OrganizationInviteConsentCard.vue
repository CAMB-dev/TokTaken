<script setup lang="ts">
import { computed, ref } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useAcceptInvitationMutation } from '~/composables/mutations/useAcceptInvitationMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useInvitationPreviewQuery } from '~/composables/queries/useInvitationPreviewQuery'
import {
  extractApiErrorCode,
  formatOrganizationError,
  getOrganizationMonogram,
  getOrganizationRoleLabel,
} from '~/lib/organization-utils'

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
  <section class="w-full max-w-[460px] rounded-3xl border border-border/80 bg-card px-7 py-9 shadow-sm sm:px-9">
    <div v-if="isLoading" class="flex flex-col items-center space-y-4 py-4">
      <Skeleton class="size-14 rounded-full" />
      <Skeleton class="h-6 w-48 rounded-full" />
      <Skeleton class="h-4 w-64 rounded-full" />
      <Skeleton class="mt-4 h-10 w-full rounded-full" />
    </div>

    <InviteStatusFallback
      v-else-if="fallbackStatus"
      :status="fallbackStatus"
      :custom-message="isPreviewError ? formatOrganizationError(previewError) : null"
    />

    <div v-else-if="preview?.organization" class="flex flex-col items-center text-center">
      <div class="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-foreground">
        <GoogleIcon name="person_add" :size="15" class="text-primary" />
        <span>{{ preview.inviter?.displayName ?? '组织管理员' }} 邀请您加入组织</span>
      </div>

      <Avatar class="mt-5 size-16">
        <AvatarImage
          v-if="preview.organization.avatarUrl"
          :src="preview.organization.avatarUrl"
          :alt="preview.organization.name"
        />
        <AvatarFallback class="bg-nav-indigo text-lg font-medium text-nav-indigo-foreground">
          {{ getOrganizationMonogram(preview.organization.name) }}
        </AvatarFallback>
      </Avatar>

      <h1 class="mt-4 text-2xl font-medium tracking-tight text-foreground">
        {{ preview.organization.name }}
      </h1>

      <div class="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
        <span class="font-mono">org:{{ preview.organization.slug }}</span>
        <span aria-hidden="true">·</span>
        <span class="tabular-nums">{{ preview.organization.memberCount }} 位成员</span>
        <span aria-hidden="true">·</span>
        <Badge variant="secondary" class="rounded-full text-[11px]">
          加入角色：{{ getOrganizationRoleLabel(preview.role) }}
        </Badge>
      </div>

      <Alert v-if="acceptError" variant="destructive" class="mt-5 rounded-2xl text-left">
        <GoogleIcon name="error" :size="18" />
        <AlertDescription>{{ acceptError }}</AlertDescription>
      </Alert>

      <div v-if="isAuthenticated && preview.alreadyMember" class="mt-7 w-full space-y-3">
        <div class="inline-flex items-center gap-1.5 rounded-full bg-nav-emerald/45 px-3.5 py-1.5 text-xs font-medium text-nav-emerald-foreground">
          <GoogleIcon name="check_circle" :size="16" filled />
          <span>您已是该组织成员</span>
        </div>
        <Button as-child class="h-11 w-full rounded-full">
          <NuxtLink :to="`/organizations/${preview.organization.id}`">前往组织</NuxtLink>
        </Button>
      </div>

      <div v-else-if="isAuthenticated" class="mt-7 flex w-full flex-col gap-2.5">
        <Button class="h-11 w-full rounded-full" :disabled="isAccepting" @click="handleAccept">
          <GoogleIcon v-if="isAccepting" name="progress_activity" :size="18" class="animate-spin" />
          <span>{{ isAccepting ? '正在加入…' : '同意并加入' }}</span>
        </Button>
        <Button as-child variant="outline" class="h-10 w-full rounded-full" :disabled="isAccepting">
          <NuxtLink to="/">暂不加入</NuxtLink>
        </Button>
      </div>

      <div v-else class="mt-7 w-full space-y-3">
        <p class="text-xs text-muted-foreground">请先登录账号以确认加入该组织</p>
        <Button as-child class="h-11 w-full rounded-full">
          <NuxtLink :to="loginRedirectLocation">登录后同意加入</NuxtLink>
        </Button>
        <Button as-child variant="outline" class="h-10 w-full rounded-full">
          <NuxtLink to="/">暂不加入</NuxtLink>
        </Button>
      </div>
    </div>
  </section>
</template>
