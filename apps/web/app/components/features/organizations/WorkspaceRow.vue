<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { getOrganizationMonogram, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

defineProps<{
  organization: OrganizationListItem
  active: boolean
}>()

const emit = defineEmits<{ selectScope: [] }>()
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
        <div>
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
    <td>
      <StatusBadge v-if="active" tone="info" icon="check_circle" label="当前视图" />
      <button v-else type="button" class="ds-btn ds-btn--text ds-btn--sm -ml-3" @click="emit('selectScope')">
        切换到此视图
      </button>
    </td>
    <td class="text-right">
      <NuxtLink
        :to="`/organizations/${organization.id}`"
        class="ds-btn ds-btn--outlined ds-btn--sm"
      >
        {{ organization.role === 'owner' || organization.role === 'admin' ? '管理' : '查看' }}
      </NuxtLink>
    </td>
  </tr>
</template>
