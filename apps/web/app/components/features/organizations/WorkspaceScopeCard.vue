<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { Building2, Check, User } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    scope: AnalyticsScopeRef
    active?: boolean
  }>(),
  {
    active: false,
  }
)

const emit = defineEmits<{
  select: [scope: AnalyticsScopeRef]
}>()

const roleLabels: Record<string, string> = {
  owner: '所有者',
  admin: '管理员',
  member: '成员',
  viewer: '只读成员',
}
</script>

<template>
  <div
    :class="
      cn(
        'flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
        props.active
          ? 'border-primary/45 bg-sidebar-accent/35'
          : 'border-border/80 bg-background/60 hover:bg-background'
      )
    "
  >
    <div class="flex min-w-0 items-center gap-3.5">
      <span
        :class="
          cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            props.scope.type === 'organization'
              ? 'bg-nav-indigo text-nav-indigo-foreground'
              : 'bg-nav-blue text-nav-blue-foreground'
          )
        "
      >
        <Building2 v-if="props.scope.type === 'organization'" class="size-5" />
        <User v-else class="size-5" />
      </span>

      <div class="min-w-0 space-y-0.5">
        <div class="flex flex-wrap items-center gap-2">
          <p class="truncate text-sm font-semibold text-foreground">
            {{ props.scope.type === 'personal' ? '个人空间' : props.scope.name }}
          </p>
          <Badge variant="secondary" class="rounded-full text-[11px]">
            {{ props.scope.type === 'personal' ? '个人' : '组织' }}
          </Badge>
          <Badge
            v-if="props.scope.role"
            variant="outline"
            class="rounded-full text-[11px]"
          >
            {{ roleLabels[props.scope.role] ?? props.scope.role }}
          </Badge>
        </div>
        <p class="truncate font-mono text-xs text-muted-foreground">
          {{ props.scope.type === 'organization' ? `org:${props.scope.slug}` : `personal · ${props.scope.slug}` }}
        </p>
      </div>
    </div>

    <div class="flex shrink-0 items-center justify-end">
      <Badge
        v-if="props.active"
        class="gap-1 rounded-full bg-sidebar-primary px-3 py-1 text-xs text-sidebar-primary-foreground"
      >
        <Check class="size-3.5" />
        <span>当前空间</span>
      </Badge>
      <Button
        v-else
        variant="outline"
        size="sm"
        class="rounded-full"
        @click="emit('select', props.scope)"
      >
        切换到此空间
      </Button>
    </div>
  </div>
</template>
