<script setup lang="ts">
import { ArrowRight, KeyRound } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

const coreScopes = ['telemetry:write', 'telemetry:read', 'analytics:read'] as const
</script>

<template>
  <SectionPanel
    title="个人访问令牌 (PAT)"
    description="为 CLI、Agent Harness 与 CI 流水线签发细粒度访问令牌，支持绑定至个人空间或指定组织。"
  >
    <div class="space-y-4">
      <div class="flex items-start gap-3 rounded-2xl border border-border/75 bg-background/70 p-3.5">
        <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-nav-emerald text-nav-emerald-foreground">
          <KeyRound class="size-5" />
        </span>
        <div class="space-y-2">
          <p class="text-xs leading-relaxed text-muted-foreground">
            已预置标准 PAT 权限模型与组织绑定契约，支持最小权限原则的遥测写入与分析读取。
          </p>
          <div class="flex flex-wrap gap-1.5">
            <Badge
              v-for="scope in coreScopes"
              :key="scope"
              variant="secondary"
              class="rounded-full font-mono text-[11px]"
            >
              {{ scope }}
            </Badge>
          </div>
        </div>
      </div>

      <div class="flex justify-end">
        <Button as-child variant="outline" size="sm" class="rounded-full">
          <NuxtLink to="/tokens">
            <span>查看 PAT 规划</span>
            <ArrowRight class="size-3.5" />
          </NuxtLink>
        </Button>
      </div>
    </div>
  </SectionPanel>
</template>
