<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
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
        variant="ghost"
        size="sm"
        class="h-9 max-w-[180px] gap-1.5 rounded-full border border-border/70 bg-card/85 px-3 text-xs font-medium text-foreground shadow-none hover:bg-card"
      >
        <GoogleIcon
          :name="isOrganizationScope ? 'corporate_fare' : 'person'"
          :size="16"
          class="text-primary"
        />
        <span class="truncate">{{ activeScopeLabel }}</span>
        <GoogleIcon name="keyboard_arrow_down" :size="16" class="text-muted-foreground" />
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
          <GoogleIcon name="person" :size="18" class="text-muted-foreground" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">个人空间</p>
            <p class="truncate text-[11px] text-muted-foreground">{{ personalScope.slug }}</p>
          </div>
          <GoogleIcon v-if="isCurrentScope(personalScope)" name="check" :size="18" class="text-primary" />
        </DropdownMenuItem>

        <DropdownMenuItem
          v-for="org in organizationScopes"
          :key="org.slug"
          class="cursor-pointer rounded-xl px-2.5 py-2"
          @click="selectScope(org)"
        >
          <GoogleIcon name="corporate_fare" :size="18" class="text-muted-foreground" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ org.name }}</p>
            <p class="truncate text-[11px] text-muted-foreground">组织 · {{ org.role ?? 'member' }}</p>
          </div>
          <GoogleIcon v-if="isCurrentScope(org)" name="check" :size="18" class="text-primary" />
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
          <GoogleIcon name="tune" :size="18" class="text-muted-foreground" />
          <span>管理个人与组织</span>
        </NuxtLink>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
