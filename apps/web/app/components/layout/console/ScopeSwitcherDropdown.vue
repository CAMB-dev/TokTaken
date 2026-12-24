<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { Building2, Check, ChevronDown, Settings2, User } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const {
  activeScope,
  activeScopeLabel,
  personalScope,
  organizationScopes,
  isOrganizationScope,
  selectScope,
} = useWorkspaceScope()

function isCurrentScope(scope: AnalyticsScopeRef): boolean {
  return activeScope.value?.type === scope.type && activeScope.value?.slug === scope.slug
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button
        variant="outline"
        size="sm"
        class="h-9 max-w-[190px] gap-2 rounded-full border-border/80 bg-card px-3.5 text-xs font-medium shadow-2xs hover:bg-card/80"
      >
        <Building2 v-if="isOrganizationScope" class="size-3.5 shrink-0 text-primary" />
        <User v-else class="size-3.5 shrink-0 text-primary" />
        <span class="truncate">{{ activeScopeLabel }}</span>
        <ChevronDown class="size-3.5 shrink-0 text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-60 rounded-2xl p-1.5">
      <DropdownMenuLabel class="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
        切换分析空间
      </DropdownMenuLabel>

      <DropdownMenuGroup>
        <DropdownMenuItem
          v-if="personalScope"
          class="cursor-pointer rounded-xl px-2.5 py-2"
          @click="selectScope(personalScope)"
        >
          <User class="size-4 text-muted-foreground" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">个人空间</p>
            <p class="truncate text-[11px] text-muted-foreground">{{ personalScope.slug }}</p>
          </div>
          <Check v-if="isCurrentScope(personalScope)" class="size-4 text-primary" />
        </DropdownMenuItem>

        <DropdownMenuItem
          v-for="org in organizationScopes"
          :key="org.slug"
          class="cursor-pointer rounded-xl px-2.5 py-2"
          @click="selectScope(org)"
        >
          <Building2 class="size-4 text-muted-foreground" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ org.name }}</p>
            <p class="truncate text-[11px] text-muted-foreground">组织 · {{ org.role ?? 'member' }}</p>
          </div>
          <Check v-if="isCurrentScope(org)" class="size-4 text-primary" />
        </DropdownMenuItem>

        <div
          v-if="organizationScopes.length === 0"
          class="px-2.5 py-2 text-xs text-muted-foreground"
        >
          尚未加入任何组织空间
        </div>
      </DropdownMenuGroup>

      <DropdownMenuSeparator />

      <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
        <NuxtLink to="/organizations" class="flex items-center gap-2">
          <Settings2 class="size-4 text-muted-foreground" />
          <span>管理个人与组织</span>
        </NuxtLink>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
