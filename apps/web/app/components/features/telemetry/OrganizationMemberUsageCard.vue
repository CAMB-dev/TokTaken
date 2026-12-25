<script setup lang="ts">
import type { OrganizationAnalyticsMemberItem } from '@toktaken/shared'
import { computed } from 'vue'
import { getOrganizationRoleLabel } from '~/lib/organization-utils'
import {
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'
import { toneForId } from '~/lib/tones'

const props = defineProps<{
  members: OrganizationAnalyticsMemberItem[]
  totalTokens: number
  memberCount: number
  activeMemberCount: number
}>()

const description = computed(
  () => `活跃 ${props.activeMemberCount} / ${props.memberCount} 位成员 · 仅展示聚合用量`
)

function shareOf(tokens: number): number {
  if (props.totalTokens <= 0 || tokens <= 0) return 0
  return Math.min(1, tokens / props.totalTokens)
}
</script>

<template>
  <SectionPanel title="成员用量" :description="description" flush>
    <EmptyState
      v-if="members.length === 0"
      icon="groups"
      title="暂无成员数据"
      description="成员接入设备并上报后，这里会汇总展示每位成员的聚合用量。"
    />
    <div v-else class="overflow-x-auto">
      <table class="ds-table">
        <thead>
          <tr>
            <th class="w-full">成员</th>
            <th class="is-num">总 Token</th>
            <th class="is-num">占比</th>
            <th class="is-num">缓存命中率</th>
            <th class="is-num">输出 Token</th>
            <th class="is-num">请求</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in members" :key="member.userId">
            <td>
              <div class="flex items-center gap-3">
                <EntityAvatar
                  :name="member.displayName"
                  :initials="member.initials"
                  :src="member.avatarUrl"
                  :tone="toneForId(member.userId)"
                />
                <div class="min-w-0">
                  <p class="ds-cell-main truncate">{{ member.displayName }}</p>
                  <p class="ds-cell-sub">{{ getOrganizationRoleLabel(member.role) }}</p>
                </div>
              </div>
            </td>
            <td class="is-num" :title="formatExactNumber(member.totalTokens)">
              {{ formatCompactTokens(member.totalTokens) }}
            </td>
            <td class="is-num">
              <div class="inline-flex items-center gap-2">
                <ProgressMeter
                  class="w-16"
                  :value="shareOf(member.totalTokens)"
                  :label="`${member.displayName} 占比 ${formatPercent(shareOf(member.totalTokens))}`"
                />
                <span class="w-11 text-right">{{ formatPercent(shareOf(member.totalTokens)) }}</span>
              </div>
            </td>
            <td class="is-num">
              {{ member.totalTokens > 0 ? formatPercent(member.cacheHitRate) : '—' }}
            </td>
            <td class="is-num" :title="formatExactNumber(member.outputTokens)">
              {{ formatCompactTokens(member.outputTokens) }}
            </td>
            <td class="is-num" :title="formatExactNumber(member.requestCount)">
              {{ formatCompactTokens(member.requestCount) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </SectionPanel>
</template>
