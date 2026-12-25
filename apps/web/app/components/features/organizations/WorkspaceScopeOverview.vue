<script setup lang="ts">
import type { AnalyticsScopeRef, OrganizationListItem } from '@toktaken/shared'
import { ref } from 'vue'
import { useOrganizationsQuery } from '~/composables/queries/useOrganizationsQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { formatOrganizationError, toOrganizationScopeRef } from '~/lib/organization-utils'

const createDialogOpen = ref(false)
const { activeScope, personalScope, selectScope } = useWorkspaceScope()
const { organizations, isPending, isError, error, refetch } = useOrganizationsQuery()

function isCurrentScope(scope: AnalyticsScopeRef): boolean {
  return activeScope.value?.type === scope.type && activeScope.value?.slug === scope.slug
}

function isActiveOrganization(org: OrganizationListItem): boolean {
  return activeScope.value?.type === 'organization' && activeScope.value?.slug === org.slug
}
</script>

<template>
  <div>
    <PageHeader title="个人与组织" description="每个空间的 Token 数据互相隔离">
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

    <div class="ds-card relative overflow-x-auto">
      <table class="ds-table">
        <thead>
          <tr>
            <th class="w-full">空间</th>
            <th>类型</th>
            <th>我的角色</th>
            <th class="is-num">成员</th>
            <th>状态</th>
            <th><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <WorkspaceRow
            v-if="personalScope"
            name="个人空间"
            :slug="personalScope.slug"
            :active="isCurrentScope(personalScope)"
            @select-scope="selectScope(personalScope)"
          />
          <WorkspaceRow
            v-for="org in organizations"
            :key="org.id"
            :name="org.name"
            :slug="org.slug"
            :organization="org"
            :active="isActiveOrganization(org)"
            @select-scope="selectScope(toOrganizationScopeRef(org))"
          />
          <tr v-if="isPending" aria-busy="true">
            <td colspan="6"><div class="ds-skeleton h-8" /></td>
          </tr>
        </tbody>
      </table>
      <EmptyState
        v-if="!isPending && !isError && organizations.length === 0"
        class="border-t"
        icon="corporate_fare"
        title="还没有加入组织"
        description="创建一个组织，或打开管理员分享的邀请链接加入。"
      />
    </div>

    <CreateOrganizationDialog v-model:open="createDialogOpen" />
  </div>
</template>
