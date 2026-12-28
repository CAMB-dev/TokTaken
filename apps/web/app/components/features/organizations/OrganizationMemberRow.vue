<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { computed } from 'vue'
import { formatZhDate, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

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

const isSelf = computed(() => props.currentUserId === props.member.userId)

const roleBadgeClass = computed(() => {
  if (props.member.role === 'owner') {
    return 'bg-(--md-sys-color-secondary-container)/75 font-medium text-(--md-sys-color-on-secondary-container)'
  }
  if (props.member.role === 'admin') {
    return 'bg-(--md-sys-color-surface-container-high) font-medium text-foreground'
  }
  return 'bg-(--md-sys-color-surface-container-low) text-muted-foreground'
})
</script>

<template>
  <tr>
    <td>
      <div class="flex items-center gap-3">
        <EntityAvatar
          :name="member.displayName"
          :initials="member.initials"
          :src="member.avatarUrl"
          :tone="toneForId(member.userId)"
        />
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <p class="ds-cell-main truncate">{{ member.displayName }}</p>
            <span
              v-if="isSelf"
              class="inline-flex h-5 shrink-0 items-center rounded-full bg-(--md-sys-color-secondary-container) px-2 text-[11px] font-medium text-(--md-sys-color-on-secondary-container)"
            >
              我
            </span>
          </div>
          <p class="ds-cell-sub truncate">{{ member.email ?? member.phoneNumber ?? '—' }}</p>
        </div>
      </div>
    </td>
    <td>
      <span
        :class="[
          'inline-flex h-6 items-center rounded-full px-2.5 text-[12px]',
          roleBadgeClass,
        ]"
      >
        {{ getOrganizationRoleLabel(member.role) }}
      </span>
    </td>
    <td class="ds-num text-muted-foreground">{{ formatZhDate(member.joinedAt) ?? '—' }}</td>
    <td class="w-16 text-right">
      <OrganizationMemberActionMenu
        :member="member"
        :current-user-id="currentUserId"
        :current-user-role="currentUserRole"
        :busy="busy"
        @update-role="(target, role) => emit('updateRole', target, role)"
        @request-transfer="(target) => emit('requestTransfer', target)"
        @request-remove="(target) => emit('requestRemove', target)"
      />
    </td>
  </tr>
</template>
