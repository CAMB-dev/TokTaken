<script setup lang="ts">
import type { OrganizationListItem } from '@toktaken/shared'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { getOrganizationMonogram, getOrganizationRoleLabel } from '~/lib/organization-utils'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    organization: OrganizationListItem
    active?: boolean
  }>(),
  {
    active: false,
  }
)

const emit = defineEmits<{
  selectScope: [organization: OrganizationListItem]
}>()
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col gap-3.5 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
        props.active
          ? 'border-primary/45 bg-sidebar-accent/35'
          : 'border-border/80 bg-background/60 hover:bg-background'
      )
    "
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <Avatar class="size-10 shrink-0">
        <AvatarImage
          v-if="props.organization.avatarUrl"
          :src="props.organization.avatarUrl"
          :alt="props.organization.name"
        />
        <AvatarFallback class="bg-nav-indigo text-xs font-medium text-nav-indigo-foreground">
          {{ getOrganizationMonogram(props.organization.name) }}
        </AvatarFallback>
      </Avatar>

      <div class="min-w-0 space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <NuxtLink
            :to="`/organizations/${props.organization.id}`"
            class="truncate text-sm font-medium text-foreground hover:text-primary"
          >
            {{ props.organization.name }}
          </NuxtLink>
          <Badge
            :variant="props.organization.role === 'owner' ? 'default' : 'secondary'"
            class="rounded-full text-[11px]"
          >
            {{ getOrganizationRoleLabel(props.organization.role) }}
          </Badge>
        </div>
        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
          <span class="truncate font-mono">org:{{ props.organization.slug }}</span>
          <span aria-hidden="true">·</span>
          <span class="tabular-nums">{{ props.organization.memberCount }} 位成员</span>
        </div>
      </div>
    </div>

    <div class="flex shrink-0 flex-wrap items-center justify-end gap-2">
      <Badge
        v-if="props.active"
        class="gap-1 rounded-full bg-sidebar-primary px-3 py-1 text-xs text-sidebar-primary-foreground"
      >
        <GoogleIcon name="check" :size="15" />
        <span>当前视角</span>
      </Badge>
      <Button
        v-else
        variant="outline"
        size="sm"
        class="rounded-full"
        @click="emit('selectScope', props.organization)"
      >
        切换视角
      </Button>

      <Button as-child variant="secondary" size="sm" class="rounded-full">
        <NuxtLink :to="`/organizations/${props.organization.id}`">
          <span>管理组织</span>
          <GoogleIcon name="arrow_forward" :size="15" />
        </NuxtLink>
      </Button>
    </div>
  </div>
</template>
