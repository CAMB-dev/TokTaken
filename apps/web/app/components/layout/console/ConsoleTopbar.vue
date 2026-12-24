<script setup lang="ts">
import { CircleHelp, LayoutGrid, Menu, MonitorSmartphone, ShieldCheck, Users } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

const emit = defineEmits<{
  openMobileMenu: []
}>()
</script>

<template>
  <header class="sticky top-0 z-30 flex h-16 w-full items-center justify-between bg-background/90 px-4 backdrop-blur-md sm:px-6">
    <div class="flex items-center gap-2">
      <Button
        variant="ghost"
        size="icon"
        class="rounded-full md:hidden"
        aria-label="打开导航菜单"
        @click="emit('openMobileMenu')"
      >
        <Menu class="size-5" />
      </Button>
      <ConsoleBrand />
    </div>

    <div class="flex items-center gap-1.5 sm:gap-2.5">
      <ScopeSwitcherDropdown />

      <Button
        as-child
        variant="ghost"
        size="icon"
        class="hidden rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
        aria-label="安全性与帮助"
      >
        <NuxtLink to="/security">
          <CircleHelp class="size-5" />
        </NuxtLink>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="hidden rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
            aria-label="快捷入口"
          >
            <LayoutGrid class="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-52 rounded-2xl p-1.5">
          <DropdownMenuLabel class="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
            控制台快捷入口
          </DropdownMenuLabel>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/organizations" class="flex items-center gap-2.5">
              <Users class="size-4 text-nav-blue-foreground" />
              <span>个人与组织空间</span>
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/devices" class="flex items-center gap-2.5">
              <MonitorSmartphone class="size-4 text-nav-emerald-foreground" />
              <span>管理设备与密钥</span>
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/security" class="flex items-center gap-2.5">
              <ShieldCheck class="size-4 text-nav-sky-foreground" />
              <span>安全性与登录</span>
            </NuxtLink>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConsoleAccountMenu />
    </div>
  </header>
</template>
