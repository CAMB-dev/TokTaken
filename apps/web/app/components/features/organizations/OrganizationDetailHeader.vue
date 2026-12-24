<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { getOrganizationMonogram, getOrganizationRoleLabel } from '~/lib/organization-utils'

const props = withDefaults(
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
  <div class="space-y-4">
    <NuxtLink
      to="/organizations"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <GoogleIcon name="arrow_back" :size="18" />
      <span>返回个人与组织</span>
    </NuxtLink>

    <div
      class="flex flex-col gap-4 rounded-3xl border border-border/75 bg-card p-6 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div class="flex min-w-0 items-center gap-4">
        <Avatar class="size-14 shrink-0">
          <AvatarImage
            v-if="props.organization.avatarUrl"
            :src="props.organization.avatarUrl"
            :alt="props.organization.name"
          />
          <AvatarFallback class="bg-nav-indigo text-base font-medium text-nav-indigo-foreground">
            {{ getOrganizationMonogram(props.organization.name) }}
          </AvatarFallback>
        </Avatar>

        <div class="min-w-0 space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <h1 class="truncate text-2xl font-medium tracking-tight text-foreground">
              {{ props.organization.name }}
            </h1>
            <Badge
              :variant="props.organization.role === 'owner' ? 'default' : 'secondary'"
              class="rounded-full text-xs"
            >
              {{ getOrganizationRoleLabel(props.organization.role) }}
            </Badge>
          </div>
          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-muted-foreground">
            <span class="font-mono text-xs">org:{{ props.organization.slug }}</span>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">{{ props.organization.memberCount }} 位成员</span>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <Badge
          v-if="props.active"
          class="gap-1 rounded-full bg-sidebar-primary px-3.5 py-1.5 text-xs text-sidebar-primary-foreground"
        >
          <GoogleIcon name="check" :size="16" />
          <span>当前视角</span>
        </Badge>
        <Button
          v-else
          variant="outline"
          size="sm"
          class="rounded-full"
          @click="emit('selectScope')"
        >
          切换至此视角
        </Button>

        <Button
          v-if="props.organization.isOwner && props.canTransferOwnership"
          variant="outline"
          size="sm"
          class="rounded-full"
          @click="emit('openTransfer')"
        >
          <GoogleIcon name="swap_horiz" :size="17" />
          <span>转让创建人</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          class="rounded-full text-destructive hover:text-destructive"
          @click="emit('openLeave')"
        >
          <GoogleIcon name="exit_to_app" :size="17" />
          <span>退出组织</span>
        </Button>
      </div>
    </div>
  </div>
</template>
