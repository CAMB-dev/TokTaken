<script setup lang="ts">
import type { OrganizationMemberRoleUpdate, OrganizationMemberSummary } from '@toktaken/shared'
import { computed, ref } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useUpdateMemberRoleMutation } from '~/composables/mutations/useOrganizationMemberMutations'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useOrganizationDetailQuery } from '~/composables/queries/useOrganizationDetailQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { formatOrganizationError, toOrganizationScopeRef } from '~/lib/organization-utils'

const props = defineProps<{ organizationId: number }>()

const { user } = useAuthSessionQuery()
const { activeScope, selectScope } = useWorkspaceScope()
const { organization, members, isPending, isError, error } = useOrganizationDetailQuery(
  () => props.organizationId
)
const { mutateAsync: updateMemberRole } = useUpdateMemberRoleMutation()

const busyUserId = ref<number | null>(null)
const actionError = ref<string | null>(null)
const leaveDialogOpen = ref(false)
const transferDialogOpen = ref(false)
const transferTarget = ref<OrganizationMemberSummary | null>(null)
const removeDialogOpen = ref(false)
const removeTarget = ref<OrganizationMemberSummary | null>(null)

const canManageInvite = computed(
  () => organization.value?.role === 'owner' || organization.value?.role === 'admin'
)
const transferCandidates = computed(() =>
  members.value.filter((member) => member.role !== 'owner' && member.userId !== user.value?.id)
)
const isCurrentScope = computed(
  () =>
    Boolean(organization.value) &&
    activeScope.value?.type === 'organization' &&
    activeScope.value.slug === organization.value?.slug
)

async function handleSelectScope() {
  if (!organization.value) return
  await selectScope(toOrganizationScopeRef(organization.value))
}

async function handleUpdateRole(member: OrganizationMemberSummary, role: OrganizationMemberRoleUpdate) {
  actionError.value = null
  busyUserId.value = member.userId
  try {
    await updateMemberRole({ organizationId: props.organizationId, userId: member.userId, role })
  } catch (err) {
    actionError.value = formatOrganizationError(err, '更新成员角色失败，请稍后重试')
  } finally {
    busyUserId.value = null
  }
}

function handleOpenTransfer(member: OrganizationMemberSummary | null = null) {
  transferTarget.value = member
  transferDialogOpen.value = true
}

function handleOpenRemove(member: OrganizationMemberSummary) {
  removeTarget.value = member
  removeDialogOpen.value = true
}
</script>

<template>
  <div v-if="isPending" class="space-y-5">
    <Skeleton class="h-28 w-full rounded-3xl" />
    <Skeleton class="h-40 w-full rounded-3xl" />
    <Skeleton class="h-56 w-full rounded-3xl" />
  </div>

  <div v-else-if="isError || !organization" class="space-y-4">
    <NuxtLink
      to="/organizations"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <GoogleIcon name="arrow_back" :size="18" />
      <span>返回个人与组织</span>
    </NuxtLink>

    <div class="rounded-3xl border border-border/80 bg-card p-8 text-center shadow-2xs">
      <span class="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <GoogleIcon name="corporate_fare" :size="24" />
      </span>
      <h2 class="mt-4 text-lg font-medium text-foreground">无法加载组织信息</h2>
      <p class="mt-1.5 text-sm text-muted-foreground">
        {{ formatOrganizationError(error, '未找到该组织或您无权访问此组织') }}
      </p>
      <Button as-child variant="outline" size="sm" class="mt-5 rounded-full">
        <NuxtLink to="/organizations">返回组织列表</NuxtLink>
      </Button>
    </div>
  </div>

  <div v-else class="space-y-5">
    <OrganizationDetailHeader
      :organization="organization"
      :active="isCurrentScope"
      :can-transfer-ownership="transferCandidates.length > 0"
      @select-scope="handleSelectScope"
      @open-leave="leaveDialogOpen = true"
      @open-transfer="handleOpenTransfer(null)"
    />

    <Alert v-if="actionError" variant="destructive" class="rounded-2xl">
      <GoogleIcon name="error" :size="18" />
      <AlertDescription>{{ actionError }}</AlertDescription>
    </Alert>

    <OrganizationInviteCard v-if="canManageInvite" :organization-id="organization.id" />

    <OrganizationMembersCard
      :members="members"
      :current-user-id="user?.id ?? null"
      :current-user-role="organization.role"
      :busy-user-id="busyUserId"
      @update-role="handleUpdateRole"
      @request-transfer="handleOpenTransfer"
      @request-remove="handleOpenRemove"
    />

    <TransferOwnershipDialog
      v-model:open="transferDialogOpen"
      :organization-id="organization.id"
      :organization-name="organization.name"
      :candidates="transferCandidates"
      :initial-target="transferTarget"
    />
    <RemoveMemberDialog
      v-model:open="removeDialogOpen"
      :organization-id="organization.id"
      :organization-name="organization.name"
      :member="removeTarget"
    />
    <LeaveOrganizationDialog
      v-model:open="leaveDialogOpen"
      :organization="organization"
      :can-transfer-ownership="transferCandidates.length > 0"
      @open-transfer="handleOpenTransfer(null)"
    />
  </div>
</template>
