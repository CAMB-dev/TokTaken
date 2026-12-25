<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { getOrganizationMonogram, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

withDefaults(
  defineProps<{
    name: string
    slug: string
    active: boolean
    /** 缺省表示个人空间 */
    organization?: OrganizationListItem
  }>(),
  { organization: undefined }
)

const emit = defineEmits<{ selectScope: [] }>()
</script>

<template>
  <tr>
    <td>
      <div class="flex items-center gap-3">
        <EntityAvatar
          v-if="organization"
          :name="name"
          :initials="getOrganizationMonogram(name)"
          :src="organization.avatarUrl"
          :tone="toneForId(organization.id)"
        />
        <span v-else class="ds-avatar ds-tone-blue"><GoogleIcon name="person" filled :size="20" /></span>
        <div>
          <NuxtLink
            v-if="organization"
            :to="`/organizations/${organization.id}`"
            class="ds-cell-main hover:underline"
          >
            {{ name }}
          </NuxtLink>
          <p v-else class="ds-cell-main">{{ name }}</p>
          <p class="ds-cell-sub">{{ slug }}</p>
        </div>
      </div>
    </td>
    <td>{{ organization ? '组织' : '个人' }}</td>
    <td>{{ organization ? getOrganizationRoleLabel(organization.role) : '—' }}</td>
    <td class="is-num">{{ organization?.memberCount ?? '—' }}</td>
    <td>
      <StatusBadge v-if="active" tone="info" icon="check_circle" label="当前空间" />
      <button v-else type="button" class="ds-btn ds-btn--text ds-btn--sm -ml-3" @click="emit('selectScope')">
        切换到此空间
      </button>
    </td>
    <td class="text-right">
      <NuxtLink
        v-if="organization"
        :to="`/organizations/${organization.id}`"
        class="ds-btn ds-btn--outlined ds-btn--sm"
      >
        {{ organization.role === 'owner' || organization.role === 'admin' ? '管理' : '查看' }}
      </NuxtLink>
    </td>
  </tr>
</template>
