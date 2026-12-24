<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { Badge } from '~/components/ui/badge'

const props = withDefaults(
  defineProps<{
    members: OrganizationMemberSummary[]
    currentUserId?: number | null
    currentUserRole: OrganizationRole
    busyUserId?: number | null
  }>(),
  {
    currentUserId: null,
    busyUserId: null,
  }
)

const emit = defineEmits<{
  updateRole: [member: OrganizationMemberSummary, role: OrganizationMemberRoleUpdate]
  requestTransfer: [member: OrganizationMemberSummary]
  requestRemove: [member: OrganizationMemberSummary]
}>()
</script>

<template>
  <SectionPanel
    title="组织成员"
    description="创建人可管理所有成员角色与转让创建人身份；管理员可邀请或移除普通成员并将其设为管理员。"
  >
    <template #actions>
      <Badge variant="secondary" class="rounded-full tabular-nums">
        共 {{ props.members.length }} 位成员
      </Badge>
    </template>

    <div class="space-y-2.5">
      <OrganizationMemberRow
        v-for="member in props.members"
        :key="member.userId"
        :member="member"
        :current-user-id="props.currentUserId"
        :current-user-role="props.currentUserRole"
        :busy="props.busyUserId === member.userId"
        @update-role="(target, role) => emit('updateRole', target, role)"
        @request-transfer="(target) => emit('requestTransfer', target)"
        @request-remove="(target) => emit('requestRemove', target)"
      />
    </div>
  </SectionPanel>
</template>
