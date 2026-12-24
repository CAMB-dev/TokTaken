<script setup lang="ts">
import type { AnalyticsScopeRef, OrganizationListItem } from '@toktaken/shared'
import { ref } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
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

async function handleSelectOrganizationScope(org: OrganizationListItem) {
  await selectScope(toOrganizationScopeRef(org))
}
</script>

<template>
  <div class="space-y-5">
    <SectionPanel
      title="个人分析空间"
      description="每位已登录用户自动拥有独立的个人空间，用于追踪个人开发与本地 Agent Harness 的 Token 消耗。"
    >
      <WorkspaceScopeCard
        v-if="personalScope"
        :scope="personalScope"
        :active="isCurrentScope(personalScope)"
        @select="selectScope"
      />
    </SectionPanel>

    <SectionPanel
      title="组织空间"
      description="创建或加入团队组织，按角色管理成员、生成可分享邀请链接并聚合组织级 Token 统计。"
    >
      <template #actions>
        <Button size="sm" class="rounded-full" @click="createDialogOpen = true">
          <GoogleIcon name="add" :size="18" />
          <span>创建组织</span>
        </Button>
      </template>

      <div v-if="isPending" class="space-y-3">
        <Skeleton class="h-20 w-full rounded-2xl" />
        <Skeleton class="h-20 w-full rounded-2xl" />
      </div>

      <Alert v-else-if="isError" variant="destructive" class="rounded-2xl">
        <GoogleIcon name="error" :size="18" />
        <AlertDescription class="flex items-center justify-between gap-3">
          <span>{{ formatOrganizationError(error, '无法加载组织列表，请稍后重试') }}</span>
          <Button variant="outline" size="sm" class="rounded-full" @click="refetch()">
            重试
          </Button>
        </AlertDescription>
      </Alert>

      <div v-else-if="organizations.length > 0" class="space-y-3">
        <OrganizationListCard
          v-for="org in organizations"
          :key="org.id"
          :organization="org"
          :active="isActiveOrganization(org)"
          @select-scope="handleSelectOrganizationScope"
        />
      </div>

      <div
        v-else
        class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-6 py-10 text-center"
      >
        <span class="flex size-12 items-center justify-center rounded-full bg-nav-indigo text-nav-indigo-foreground">
          <GoogleIcon name="corporate_fare" :size="24" />
        </span>
        <h3 class="mt-4 text-base font-medium text-foreground">暂无所属组织</h3>
        <p class="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          创建您的第一个组织，或通过管理员分享的邀请链接加入现有组织，开启团队级协作与 Token 归因分析。
        </p>
        <div class="mt-5">
          <Button size="sm" class="rounded-full" @click="createDialogOpen = true">
            <GoogleIcon name="add" :size="18" />
            <span>创建组织</span>
          </Button>
        </div>
      </div>
    </SectionPanel>

    <CreateOrganizationDialog v-model:open="createDialogOpen" />
  </div>
</template>
