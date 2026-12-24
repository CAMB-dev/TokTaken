<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { Building2, Plus } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScope, personalScope, organizationScopes, selectScope } = useWorkspaceScope()

function isCurrent(scope: AnalyticsScopeRef): boolean {
  return activeScope.value?.type === scope.type && activeScope.value?.slug === scope.slug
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
        :active="isCurrent(personalScope)"
        @select="selectScope"
      />
    </SectionPanel>

    <SectionPanel
      title="组织空间"
      description="支持将多个项目、成员与组织级 PAT 聚合至统一组织空间，实现团队级成本分摊与配额治理。"
    >
      <div v-if="organizationScopes.length > 0" class="space-y-3">
        <WorkspaceScopeCard
          v-for="org in organizationScopes"
          :key="org.slug"
          :scope="org"
          :active="isCurrent(org)"
          @select="selectScope"
        />
      </div>

      <div
        v-else
        class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-6 py-10 text-center"
      >
        <span class="flex size-12 items-center justify-center rounded-full bg-nav-indigo text-nav-indigo-foreground">
          <Building2 class="size-6" />
        </span>
        <h3 class="mt-4 text-base font-medium text-foreground">暂无所属组织</h3>
        <p class="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          组织创建、成员邀请与组织级 Token 汇总报表已预留完整数据模型（`org:&lt;slug&gt;` 作用域与 RBAC 角色），将在下一阶段开放自助创建。
        </p>
        <div class="mt-5 flex items-center gap-2">
          <Button variant="outline" size="sm" class="rounded-full" disabled>
            <Plus class="size-4" />
            <span>创建组织</span>
          </Button>
          <Badge variant="secondary" class="rounded-full text-[11px]">即将推出</Badge>
        </div>
      </div>
    </SectionPanel>
  </div>
</template>
