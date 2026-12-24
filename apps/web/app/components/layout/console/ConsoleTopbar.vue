<script setup lang="ts">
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
  <header class="sticky top-0 z-30 flex h-16 w-full items-center justify-between bg-background/95 px-4 backdrop-blur-md sm:px-5">
    <div class="flex items-center gap-2">
      <Button
        variant="ghost"
        size="icon"
        class="size-10 rounded-full md:hidden"
        aria-label="打开导航菜单"
        @click="emit('openMobileMenu')"
      >
        <GoogleIcon name="menu" :size="22" />
      </Button>
      <ConsoleBrand />
    </div>

    <div class="flex items-center gap-1 sm:gap-2">
      <ScopeSwitcherDropdown />

      <Button
        as-child
        variant="ghost"
        size="icon"
        class="hidden size-10 rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
        aria-label="安全性与帮助"
      >
        <NuxtLink to="/security">
          <GoogleIcon name="help" :size="22" />
        </NuxtLink>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="hidden size-10 rounded-full text-muted-foreground hover:text-foreground sm:inline-flex"
            aria-label="快捷入口"
          >
            <GoogleIcon name="apps" :size="22" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="w-52 rounded-2xl p-1.5">
          <DropdownMenuLabel class="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
            控制台快捷入口
          </DropdownMenuLabel>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/analytics" class="flex items-center gap-2.5">
              <GoogleIcon name="auto_awesome" :filled="true" :size="18" class="text-nav-purple-foreground" />
              <span>Token 统计</span>
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/organizations" class="flex items-center gap-2.5">
              <GoogleIcon name="groups" :size="18" class="text-nav-blue-foreground" />
              <span>个人与组织空间</span>
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/devices" class="flex items-center gap-2.5">
              <GoogleIcon name="badge" :size="18" class="text-nav-emerald-foreground" />
              <span>管理设备与密钥</span>
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem as-child class="cursor-pointer rounded-xl px-2.5 py-2">
            <NuxtLink to="/security" class="flex items-center gap-2.5">
              <GoogleIcon name="lock" :size="18" class="text-nav-sky-foreground" />
              <span>安全性与登录</span>
            </NuxtLink>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConsoleAccountMenu />
    </div>
  </header>
</template>
