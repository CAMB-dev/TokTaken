<script setup lang="ts">
import type { TelemetryRecentTurnItem } from '@toktaken/shared'

defineProps<{ turns: TelemetryRecentTurnItem[] }>()
</script>

<template>
  <SectionPanel title="最近的 Turn" :description="`${turns.length} 条，按结束时间倒序`" flush>
    <table v-if="turns.length > 0" class="ds-table">
      <thead>
        <tr>
          <th>结束时间</th>
          <th>Harness / 项目</th>
          <th>模型 / 设备</th>
          <th>状态</th>
          <th class="is-num">请求</th>
          <th class="is-num">耗时</th>
          <th class="is-num">总 Token</th>
          <th class="is-num">输入</th>
          <th class="is-num">缓存读取</th>
          <th class="is-num">缓存写入</th>
          <th class="is-num">输出</th>
          <th class="is-num">推理</th>
        </tr>
      </thead>
      <tbody>
        <RecentTurnRow v-for="turn in turns" :key="turn.turnId" :turn="turn" />
      </tbody>
    </table>
    <EmptyState v-else icon="schedule" title="没有符合筛选条件的 Turn" />
  </SectionPanel>
</template>
