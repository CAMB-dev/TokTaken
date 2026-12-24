<script setup lang="ts">
import { ArrowRight, Building2, User } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScope, activeScopeLabel, organizationScopes, isOrganizationScope } =
  useWorkspaceScope()
</script>

<template>
  <SectionPanel
    title="个人与组织分析空间"
    description="在个人统计视图与团队组织视角间自由切换，后续所有 Token 趋势与成本账单均按空间隔离。"
  >
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3 rounded-2xl border border-border/75 bg-background/70 p-3.5">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-nav-blue text-nav-blue-foreground">
            <Building2 v-if="isOrganizationScope" class="size-5" />
            <User v-else class="size-5" />
          </span>
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-foreground">{{ activeScopeLabel }}</p>
            <p class="truncate text-xs text-muted-foreground">
              {{ activeScope?.slug ?? 'personal' }} · 已关联 {{ organizationScopes.length }} 个组织
            </p>
          </div>
        </div>
        <Badge variant="secondary" class="shrink-0 rounded-full text-[11px]">
          {{ isOrganizationScope ? '组织视角' : '个人视角' }}
        </Badge>
      </div>

      <div class="flex justify-end">
        <Button as-child variant="outline" size="sm" class="rounded-full">
          <NuxtLink to="/organizations">
            <span>管理分析空间</span>
            <ArrowRight class="size-3.5" />
          </NuxtLink>
        </Button>
      </div>
    </div>
  </SectionPanel>
</template>
