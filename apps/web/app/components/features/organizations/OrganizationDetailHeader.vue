<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { getOrganizationMonogram, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { toneForId } from '~/lib/tones'

withDefaults(
  defineProps<{
    organization: OrganizationListItem
    active?: boolean
    canTransferOwnership?: boolean
  }>(),
  {
    active: false,
    canTransferOwnership: false,
  }
)

const emit = defineEmits<{
  selectScope: []
  openLeave: []
  openTransfer: []
}>()
</script>

<template>
  <div>
    <NuxtLink to="/organizations" class="ds-btn ds-btn--text mb-2 -ml-3">
      <GoogleIcon name="arrow_back" :size="18" />
      返回组织列表
    </NuxtLink>

    <header class="ds-pagehead items-center">
      <div class="flex min-w-0 items-center gap-4">
        <EntityAvatar
          size="lg"
          :name="organization.name"
          :initials="getOrganizationMonogram(organization.name)"
          :src="organization.avatarUrl"
          :tone="toneForId(organization.id)"
        />
        <div class="min-w-0">
          <h1 class="ds-h1 truncate">{{ organization.name }}</h1>
          <p class="ds-caption">
            {{ organization.slug }} · 你的角色：{{ getOrganizationRoleLabel(organization.role) }}
          </p>
        </div>
      </div>

      <div class="ds-pagehead__actions">
        <StatusBadge v-if="active" tone="info" icon="check_circle" label="当前视图" />
        <button v-else type="button" class="ds-btn ds-btn--filled" @click="emit('selectScope')">
          切换到此视图
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <button type="button" class="ds-btn ds-btn--icon" aria-label="更多操作" title="更多操作">
              <GoogleIcon name="more_vert" :size="24" />
            </button>
          </DropdownMenuTrigger>
          <MenuPanel align="end">
            <template v-if="organization.isOwner && canTransferOwnership">
              <MenuItem icon="swap_horiz" label="转让创建人身份" @select="emit('openTransfer')" />
              <MenuDivider />
            </template>
            <MenuItem icon="logout" danger label="退出组织" @select="emit('openLeave')" />
          </MenuPanel>
        </DropdownMenu>
      </div>
    </header>
  </div>
</template>
