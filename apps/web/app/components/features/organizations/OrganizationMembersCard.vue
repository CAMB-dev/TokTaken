<script setup lang="ts">
import type {
  OrganizationMemberRoleUpdate,
  OrganizationMemberSummary,
  OrganizationRole,
} from '@toktaken/shared'
import { computed, ref } from 'vue'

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

const searchQuery = ref('')

const showSearch = computed(() => props.members.length >= 6)

const adminCount = computed(
  () => props.members.filter((member) => member.role === 'admin').length
)

const filteredMembers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return props.members
  return props.members.filter((member) => {
    const target = [member.displayName, member.email ?? '', member.phoneNumber ?? '']
      .join(' ')
      .toLowerCase()
    return target.includes(q)
  })
})
</script>

<template>
  <section class="ds-card flex flex-col overflow-hidden" aria-label="组织成员">
    <header class="flex flex-wrap items-center justify-between gap-3 px-6 pt-[18px] pb-2">
      <div class="ds-card__head min-w-0">
        <span class="ds-card__icon">
          <GoogleIcon name="groups" :size="20" />
        </span>
        <h2 class="ds-card__title truncate">组织成员</h2>
        <span
          class="ds-num inline-flex h-6 shrink-0 items-center rounded-full bg-(--md-sys-color-surface-container-high) px-2.5 text-[12px] font-medium text-muted-foreground"
        >
          {{ members.length }} 人
        </span>
      </div>

      <div v-if="showSearch" class="relative w-full max-w-[220px]">
        <GoogleIcon
          name="search"
          :size="17"
          class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜索成员…"
          aria-label="搜索组织成员"
          class="h-8 w-full rounded-full bg-(--md-sys-color-surface-container-low) pr-7 pl-8 text-[13px] text-foreground placeholder:text-muted-foreground focus:bg-(--md-sys-color-surface-container-high) focus:outline-none"
        >
        <button
          v-if="searchQuery"
          type="button"
          class="absolute top-1/2 right-1.5 inline-flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          aria-label="清空搜索"
          title="清空搜索"
          @click="searchQuery = ''"
        >
          <GoogleIcon name="close" :size="15" />
        </button>
      </div>
      <span
        v-else-if="adminCount > 0"
        class="ds-micro ds-num text-muted-foreground"
      >
        含 {{ adminCount }} 位管理员
      </span>
    </header>

    <div class="min-w-0 flex-1 overflow-x-auto">
      <table
        class="ds-table w-full [&_tbody_td]:border-(--md-sys-color-outline-variant)/35 [&_thead_th]:h-11 [&_thead_th]:border-(--md-sys-color-outline-variant)/45"
      >
        <thead>
          <tr>
            <th>用户</th>
            <th>角色</th>
            <th>加入日期</th>
            <th class="w-16 text-right"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <OrganizationMemberRow
            v-for="member in filteredMembers"
            :key="member.userId"
            :member="member"
            :current-user-id="currentUserId"
            :current-user-role="currentUserRole"
            :busy="busyUserId === member.userId"
            @update-role="(target, role) => emit('updateRole', target, role)"
            @request-transfer="(target) => emit('requestTransfer', target)"
            @request-remove="(target) => emit('requestRemove', target)"
          />
          <tr v-if="filteredMembers.length === 0">
            <td colspan="4" class="py-10 text-center text-muted-foreground">
              没有找到匹配的成员
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
