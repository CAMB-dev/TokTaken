<script setup lang="ts">
import { LogOut, MonitorSmartphone, ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { Badge } from '~/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { useLogoutMutation } from '~/composables/mutations/useLogoutMutation'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { user } = useAuthSessionQuery()
const { activeScopeLabel } = useWorkspaceScope()
const { mutate: logout, isPending: isLoggingOut } = useLogoutMutation()

const contactSubtitle = computed(() => {
  return user.value?.email ?? user.value?.phoneNumber ?? '第三方安全认证账号'
})

const providerLabels = computed(() => {
  return (user.value?.identities ?? []).map((identity) =>
    identity.provider === 'github' ? 'GitHub' : '手机号 (Logto)'
  )
})
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="flex size-9 cursor-pointer items-center justify-center rounded-full ring-2 ring-primary/45 ring-offset-2 ring-offset-background transition-all hover:ring-primary focus-visible:outline-none focus-visible:ring-ring"
        aria-label="打开账号菜单"
      >
        <Avatar class="size-9">
          <AvatarImage v-if="user?.avatarUrl" :src="user.avatarUrl" :alt="user.displayName" />
          <AvatarFallback class="bg-nav-blue text-xs font-semibold text-nav-blue-foreground">
            {{ user?.initials ?? 'TT' }}
          </AvatarFallback>
        </Avatar>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuContent align="end" class="w-72 rounded-2xl p-2">
      <div class="flex items-center gap-3 rounded-xl bg-background/80 p-3">
        <Avatar class="size-11 ring-1 ring-border">
          <AvatarImage v-if="user?.avatarUrl" :src="user.avatarUrl" :alt="user.displayName" />
          <AvatarFallback class="bg-nav-blue text-sm font-semibold text-nav-blue-foreground">
            {{ user?.initials ?? 'TT' }}
          </AvatarFallback>
        </Avatar>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-foreground">
            {{ user?.displayName ?? 'TokTaken 用户' }}
          </p>
          <p class="truncate text-xs text-muted-foreground">{{ contactSubtitle }}</p>
          <div class="mt-1.5 flex flex-wrap gap-1">
            <Badge variant="secondary" class="rounded-full px-2 py-0 text-[10px]">
              {{ activeScopeLabel }}
            </Badge>
            <Badge
              v-for="label in providerLabels"
              :key="label"
              variant="outline"
              class="rounded-full px-2 py-0 text-[10px]"
            >
              {{ label }}
            </Badge>
          </div>
        </div>
      </div>

      <DropdownMenuSeparator class="my-1.5" />

      <DropdownMenuGroup>
        <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
          <NuxtLink to="/security" class="flex items-center gap-2.5">
            <ShieldCheck class="size-4 text-muted-foreground" />
            <span>安全性与登录</span>
          </NuxtLink>
        </DropdownMenuItem>
        <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
          <NuxtLink to="/devices" class="flex items-center gap-2.5">
            <MonitorSmartphone class="size-4 text-muted-foreground" />
            <span>设备与密钥</span>
          </NuxtLink>
        </DropdownMenuItem>
      </DropdownMenuGroup>

      <DropdownMenuSeparator class="my-1.5" />

      <DropdownMenuItem
        class="cursor-pointer rounded-xl px-2.5 py-2 text-destructive focus:text-destructive"
        :disabled="isLoggingOut"
        @click="logout()"
      >
        <LogOut class="size-4" />
        <span>{{ isLoggingOut ? '正在退出…' : '退出登录' }}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
