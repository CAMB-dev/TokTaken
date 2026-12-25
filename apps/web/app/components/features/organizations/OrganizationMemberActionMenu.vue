<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { computed } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

const props = withDefaults(
  defineProps<{
    member: OrganizationMemberSummary
    currentUserId?: number | null
    currentUserRole: OrganizationRole
    busy?: boolean
  }>(),
  {
    currentUserId: null,
    busy: false,
  }
)

const emit = defineEmits<{
  updateRole: [member: OrganizationMemberSummary, role: OrganizationMemberRoleUpdate]
  requestTransfer: [member: OrganizationMemberSummary]
  requestRemove: [member: OrganizationMemberSummary]
}>()

const isProtectedTarget = computed(
  () => props.currentUserId === props.member.userId || props.member.role === 'owner'
)
const isTargetAdmin = computed(() => props.member.role === 'admin')

const canPromoteToAdmin = computed(
  () =>
    !isProtectedTarget.value &&
    !isTargetAdmin.value &&
    (props.currentUserRole === 'owner' || props.currentUserRole === 'admin')
)

const canDemoteToMember = computed(
  () => !isProtectedTarget.value && isTargetAdmin.value && props.currentUserRole === 'owner'
)

const canTransferOwnership = computed(
  () => !isProtectedTarget.value && props.currentUserRole === 'owner'
)

const canRemoveMember = computed(() => {
  if (isProtectedTarget.value) return false
  if (props.currentUserRole === 'owner') return true
  return props.currentUserRole === 'admin' && !isTargetAdmin.value
})

const hasActions = computed(
  () =>
    canPromoteToAdmin.value ||
    canDemoteToMember.value ||
    canTransferOwnership.value ||
    canRemoveMember.value
)
</script>

<template>
  <DropdownMenu v-if="hasActions">
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="ds-btn ds-btn--icon"
        :disabled="busy"
        :aria-label="`管理${member.displayName}`"
        title="管理成员"
      >
        <SpinnerIcon v-if="busy" :size="20" />
        <GoogleIcon v-else name="more_vert" :size="24" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel align="end">
      <MenuItem
        v-if="canPromoteToAdmin"
        icon="admin_panel_settings"
        label="设为管理员"
        @select="emit('updateRole', member, 'admin')"
      />
      <MenuItem
        v-if="canDemoteToMember"
        icon="shield_person"
        label="取消管理员"
        @select="emit('updateRole', member, 'member')"
      />
      <MenuItem
        v-if="canTransferOwnership"
        icon="swap_horiz"
        label="转让创建人身份"
        @select="emit('requestTransfer', member)"
      />
      <template v-if="canRemoveMember">
        <MenuDivider />
        <MenuItem icon="person_remove" danger label="移除成员" @select="emit('requestRemove', member)" />
      </template>
    </MenuPanel>
  </DropdownMenu>
</template>
