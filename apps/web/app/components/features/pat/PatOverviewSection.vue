<script setup lang="ts">
import { KeyRound, Plus } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScopeLabel, isOrganizationScope } = useWorkspaceScope()
</script>

<template>
  <div class="space-y-5">
    <SectionPanel
      title="已签发的访问令牌"
      :description="`当前作用域：${activeScopeLabel}（${isOrganizationScope ? '组织级绑定' : '个人级绑定'}）。PAT 仅在创建时展示一次明文，服务端仅存摘要哈希与前缀。`"
    >
      <div
        class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/60 px-6 py-10 text-center"
      >
        <span class="flex size-12 items-center justify-center rounded-full bg-nav-emerald text-nav-emerald-foreground">
          <KeyRound class="size-6" />
        </span>
        <h3 class="mt-4 text-base font-medium text-foreground">尚未签发个人访问令牌</h3>
        <p class="mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
          PAT 创建、吊销与过期时间管理契约已在共享类型层就绪，支持一键生成带前缀标识的安全令牌用于 CLI 与 Harness 实时上报。
        </p>
        <div class="mt-5 flex items-center gap-2">
          <Button variant="outline" size="sm" class="rounded-full" disabled>
            <Plus class="size-4" />
            <span>生成新 PAT</span>
          </Button>
          <Badge variant="secondary" class="rounded-full text-[11px]">即将推出</Badge>
        </div>
      </div>
    </SectionPanel>

    <SectionPanel
      title="PAT 权限作用域模型"
      description="所有 PAT 遵循最小权限原则，创建时可按需组合以下作用域并限定生效空间（个人或指定组织）。"
    >
      <PatScopeBadgeList />
    </SectionPanel>
  </div>
</template>
