<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { computed } from 'vue'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Badge } from '~/components/ui/badge'
import { formatZhDate, getOrganizationRoleLabel } from '~/lib/organization-utils'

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
const contactLine = computed(() => props.member.email ?? props.member.phoneNumber ?? '已验证成员')
const joinedDateLabel = computed(() => formatZhDate(props.member.joinedAt))
const roleBadgeVariant = computed(() => {
  if (props.member.role === 'owner') return 'default'
  if (props.member.role === 'admin') return 'secondary'
  return 'outline'
})
</script>

<template>
  <div
    class="flex flex-col gap-3 rounded-2xl border border-border/75 bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <Avatar class="size-10 shrink-0">
        <AvatarImage
          v-if="props.member.avatarUrl"
          :src="props.member.avatarUrl"
          :alt="props.member.displayName"
        />
        <AvatarFallback class="bg-nav-blue text-xs font-medium text-nav-blue-foreground">
          {{ props.member.initials }}
        </AvatarFallback>
      </Avatar>

      <div class="min-w-0 space-y-0.5">
        <div class="flex flex-wrap items-center gap-2">
          <p class="truncate text-sm font-medium text-foreground">
            {{ props.member.displayName }}
          </p>
          <span v-if="isSelf" class="text-xs font-normal text-muted-foreground">(我)</span>
          <Badge :variant="roleBadgeVariant" class="rounded-full text-[11px]">
            {{ getOrganizationRoleLabel(props.member.role) }}
          </Badge>
        </div>

        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
          <span class="truncate">{{ contactLine }}</span>
          <template v-if="joinedDateLabel">
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">加入于 {{ joinedDateLabel }}</span>
          </template>
        </div>
      </div>
    </div>

    <div class="flex shrink-0 items-center justify-end">
      <OrganizationMemberActionMenu
        :member="props.member"
        :current-user-id="props.currentUserId"
        :current-user-role="props.currentUserRole"
        :busy="props.busy"
        @update-role="(target, role) => emit('updateRole', target, role)"
        @request-transfer="(target) => emit('requestTransfer', target)"
        @request-remove="(target) => emit('requestRemove', target)"
      />
    </div>
  </div>
</template>
