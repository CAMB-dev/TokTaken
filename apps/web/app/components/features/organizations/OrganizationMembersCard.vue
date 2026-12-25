<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'

withDefaults(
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
  <SectionPanel title="成员" :description="`${members.length} 位`" flush>
    <table class="ds-table">
      <thead>
        <tr>
          <th>成员</th>
          <th>角色</th>
          <th>加入日期</th>
          <th><span class="sr-only">操作</span></th>
        </tr>
      </thead>
      <tbody>
        <OrganizationMemberRow
          v-for="member in members"
          :key="member.userId"
          :member="member"
          :current-user-id="currentUserId"
          :current-user-role="currentUserRole"
          :busy="busyUserId === member.userId"
          @update-role="(target, role) => emit('updateRole', target, role)"
          @request-transfer="(target) => emit('requestTransfer', target)"
          @request-remove="(target) => emit('requestRemove', target)"
        />
      </tbody>
    </table>
  </SectionPanel>
</template>
