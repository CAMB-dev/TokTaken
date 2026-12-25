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
          <p class="ds-cell-main">
            {{ member.displayName }}<span v-if="isSelf" class="font-normal text-muted-foreground">（我）</span>
          </p>
          <p class="ds-cell-sub">{{ member.email ?? member.phoneNumber ?? '—' }}</p>
        </div>
      </div>
    </td>
    <td>{{ getOrganizationRoleLabel(member.role) }}</td>
    <td class="ds-num">{{ formatZhDate(member.joinedAt) ?? '—' }}</td>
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
