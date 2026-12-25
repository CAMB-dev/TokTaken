<script setup lang="ts">
import type { OrganizationMemberRoleUpdate, OrganizationMemberSummary } from '@toktaken/shared'
import { computed, ref } from 'vue'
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
  <OrganizationDetailSkeleton v-if="isPending" />

  <div v-else-if="isError || !organization" class="ds-card">
    <EmptyState
      icon="corporate_fare"
      title="无法打开这个组织"
      :description="formatOrganizationError(error, '组织不存在，或你没有访问权限。')"
    >
      <NuxtLink to="/organizations" class="ds-btn ds-btn--tonal">返回个人与组织</NuxtLink>
    </EmptyState>
  </div>

  <div v-else>
    <OrganizationDetailHeader
      :organization="organization"
      :active="isCurrentScope"
      :can-transfer-ownership="transferCandidates.length > 0"
      @select-scope="handleSelectScope"
      @open-leave="leaveDialogOpen = true"
      @open-transfer="handleOpenTransfer(null)"
    />

    <InlineAlert v-if="actionError" class="mb-5">{{ actionError }}</InlineAlert>

    <div class="grid items-start gap-5 @min-[1100px]/page:grid-cols-12">
      <OrganizationMembersCard
        :class="canManageInvite ? '@min-[1100px]/page:col-span-8' : '@min-[1100px]/page:col-span-12'"
        :members="members"
        :current-user-id="user?.id ?? null"
        :current-user-role="organization.role"
        :busy-user-id="busyUserId"
        @update-role="handleUpdateRole"
        @request-transfer="handleOpenTransfer"
        @request-remove="handleOpenRemove"
      />
      <OrganizationInviteCard
        v-if="canManageInvite"
        class="@min-[1100px]/page:col-span-4"
        :organization-id="organization.id"
      />
    </div>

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
