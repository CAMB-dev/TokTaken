<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { ref } from 'vue'
import { useOrganizationsQuery } from '~/composables/queries/useOrganizationsQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { formatOrganizationError, toOrganizationScopeRef } from '~/lib/organization-utils'

const createDialogOpen = ref(false)
const { activeScope, selectScope } = useWorkspaceScope()
const { organizations, isPending, isError, error, refetch } = useOrganizationsQuery()

function isActiveOrganization(org: OrganizationListItem): boolean {
  return activeScope.value?.type === 'organization' && activeScope.value?.slug === org.slug
}
</script>

<template>
  <div>
    <PageHeader title="组织" description="创建或加入组织后，可在组织视图查看全员的聚合 Token 用量">
      <template #actions>
        <button type="button" class="ds-btn ds-btn--filled" @click="createDialogOpen = true">
          <GoogleIcon name="add" :size="18" />
          创建组织
        </button>
      </template>
    </PageHeader>

    <InlineAlert v-if="isError" class="mb-5">
      {{ formatOrganizationError(error, '无法加载组织列表') }}
      <template #action>
        <button type="button" class="ds-btn ds-btn--text ds-btn--sm" @click="refetch()">重试</button>
      </template>
    </InlineAlert>

    <div v-if="!isPending && !isError && organizations.length === 0" class="ds-card">
      <EmptyState
        icon="corporate_fare"
        title="还没有加入任何组织"
        description="创建一个组织并通过链接邀请成员，或打开管理员分享的邀请链接加入。成员的个人设备明细保持私密，组织视图仅展示全员聚合用量。"
      >
        <button type="button" class="ds-btn ds-btn--filled" @click="createDialogOpen = true">
          <GoogleIcon name="add" :size="18" />
          创建组织
        </button>
      </EmptyState>
    </div>

    <div v-else class="ds-card relative overflow-x-auto">
      <table class="ds-table">
        <thead>
          <tr>
            <th class="w-full">组织</th>
            <th>我的角色</th>
            <th class="is-num">成员</th>
            <th>视图状态</th>
            <th><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <WorkspaceRow
            v-for="org in organizations"
            :key="org.id"
            :organization="org"
            :active="isActiveOrganization(org)"
            @select-scope="selectScope(toOrganizationScopeRef(org))"
          />
          <tr v-if="isPending" aria-busy="true">
            <td colspan="5"><div class="ds-skeleton h-8" /></td>
          </tr>
        </tbody>
      </table>
    </div>

    <CreateOrganizationDialog v-model:open="createDialogOpen" />
  </div>
</template>
