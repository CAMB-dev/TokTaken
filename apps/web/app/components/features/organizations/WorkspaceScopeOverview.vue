<script setup lang="ts">
import { ref } from 'vue'
import { useOrganizationsQuery } from '~/composables/queries/useOrganizationsQuery'
import { formatOrganizationError } from '~/lib/organization-utils'

const createDialogOpen = ref(false)
const { organizations, isPending, isError, error, refetch } = useOrganizationsQuery()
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
      <table class="ds-table [&_td]:px-6 [&_th]:px-6">
        <thead>
          <tr>
            <th>组织</th>
            <th>我的角色</th>
            <th class="is-num">成员</th>
            <th>创建时间</th>
            <th class="w-28 text-right"><span class="sr-only">操作</span></th>
          </tr>
        </thead>
        <tbody>
          <WorkspaceRow
            v-for="org in organizations"
            :key="org.id"
            :organization="org"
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
