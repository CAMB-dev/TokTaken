<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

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
      <Button
        variant="ghost"
        size="icon"
        class="size-9 rounded-full text-muted-foreground hover:text-foreground"
        :disabled="props.busy"
        aria-label="成员操作"
      >
        <GoogleIcon name="more_vert" :size="20" />
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-48 rounded-2xl p-1.5">
      <DropdownMenuItem
        v-if="canPromoteToAdmin"
        class="cursor-pointer rounded-xl px-2.5 py-2"
        @click="emit('updateRole', props.member, 'admin')"
      >
        <GoogleIcon name="admin_panel_settings" :size="18" class="text-muted-foreground" />
        <span>设为管理员</span>
      </DropdownMenuItem>

      <DropdownMenuItem
        v-if="canDemoteToMember"
        class="cursor-pointer rounded-xl px-2.5 py-2"
        @click="emit('updateRole', props.member, 'member')"
      >
        <GoogleIcon name="shield_person" :size="18" class="text-muted-foreground" />
        <span>取消管理员</span>
      </DropdownMenuItem>

      <DropdownMenuItem
        v-if="canTransferOwnership"
        class="cursor-pointer rounded-xl px-2.5 py-2"
        @click="emit('requestTransfer', props.member)"
      >
        <GoogleIcon name="swap_horiz" :size="18" class="text-muted-foreground" />
        <span>转让创建人身份</span>
      </DropdownMenuItem>

      <DropdownMenuSeparator v-if="canRemoveMember" class="my-1" />

      <DropdownMenuItem
        v-if="canRemoveMember"
        class="cursor-pointer rounded-xl px-2.5 py-2 text-destructive focus:text-destructive"
        @click="emit('requestRemove', props.member)"
      >
        <GoogleIcon name="person_remove" :size="18" />
        <span>移除成员</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
