<script setup lang="ts">
import type { TelemetryRecentTurnItem } from '@toktaken/shared'
import { Badge } from '~/components/ui/badge'

defineProps<{
  turns: TelemetryRecentTurnItem[]
}>()
</script>

<template>
  <SectionPanel
    title="最近 Turn 记录"
    description="按结束时间倒序展示最近采集的 Agent Turn、涉及模型与精细 Token 构成。"
  >
    <template #actions>
      <Badge variant="secondary" class="rounded-full px-3 py-1 font-mono text-xs tabular-nums">
        {{ turns.length }} 条记录
      </Badge>
    </template>

    <div v-if="turns.length > 0" class="overflow-x-auto">
      <table class="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr class="border-b border-border/75 text-xs font-medium text-muted-foreground">
            <th class="pr-3 pb-2.5 font-medium">时间 / Turn</th>
            <th class="px-3 pb-2.5 font-medium">Harness / 项目</th>
            <th class="px-3 pb-2.5 font-medium">设备 / 模型</th>
            <th class="px-3 pb-2.5 text-right font-medium">调用 / 耗时</th>
            <th class="px-3 pb-2.5 text-right font-medium">Token 构成</th>
            <th class="pb-2.5 pl-3 text-right font-medium">状态</th>
          </tr>
        </thead>
        <tbody>
          <RecentTurnRow v-for="turn in turns" :key="turn.turnId" :turn="turn" />
        </tbody>
      </table>
    </div>

    <div
      v-else
      class="flex h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-background/50 text-center"
    >
      <GoogleIcon name="schedule" :size="24" class="text-muted-foreground/75" />
      <p class="mt-2 text-xs text-muted-foreground">
        当前筛选条件下暂无 Turn 明细记录
      </p>
    </div>
  </SectionPanel>
</template>
