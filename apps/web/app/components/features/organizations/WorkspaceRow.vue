<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import {
  formatZhDateTime,
  getOrganizationMonogram,
  getOrganizationRoleLabel,
} from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

defineProps<{
  organization: OrganizationListItem
}>()
</script>

<template>
  <tr>
    <td>
      <div class="flex items-center gap-3">
        <EntityAvatar
          :name="organization.name"
          :initials="getOrganizationMonogram(organization.name)"
          :src="organization.avatarUrl"
          :tone="toneForId(organization.id)"
        />
        <div class="min-w-0">
          <NuxtLink
            :to="`/organizations/${organization.id}`"
            class="ds-cell-main hover:underline"
          >
            {{ organization.name }}
          </NuxtLink>
          <p class="ds-cell-sub">{{ organization.slug }}</p>
        </div>
      </div>
    </td>
    <td>{{ getOrganizationRoleLabel(organization.role) }}</td>
    <td class="is-num">{{ organization.memberCount }}</td>
    <td class="ds-num text-muted-foreground">
      {{ formatZhDateTime(organization.createdAt) ?? '—' }}
    </td>
    <td class="w-28 text-right">
      <NuxtLink
        :to="`/organizations/${organization.id}`"
        class="ds-btn ds-btn--outlined ds-btn--sm"
      >
        {{ organization.role === 'owner' || organization.role === 'admin' ? '管理' : '查看' }}
      </NuxtLink>
    </td>
  </tr>
</template>
