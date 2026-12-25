<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { CONSOLE_NAV_ITEMS } from '~/lib/console-nav'

defineProps<{ collapsed: boolean }>()

const route = useRoute()
const navRef = useTemplateRef<HTMLElement>('nav')

const footerLinks = [
  { label: '隐私权', to: '/security' },
  { label: '条款', to: '/security' },
  { label: '帮助', to: '/security' },
  { label: '关于', to: '/' },
] as const

function isRouteActive(path?: string): boolean {
  if (!path) return false
  return route.path === path || (path !== '/' && route.path.startsWith(`${path}/`))
}

// 窄屏时导航是横向滚动条，保证当前项可见
async function revealActiveItem() {
  await nextTick()
  navRef.value
    ?.querySelector('[aria-current="page"]')
    ?.scrollIntoView({ block: 'nearest', inline: 'center' })
}

onMounted(revealActiveItem)
watch(() => route.path, revealActiveItem)
</script>

<template>
  <div class="ds-side">
    <div class="ds-side__scope">
      <ScopeSwitcherDropdown />
    </div>
    <nav ref="nav" class="ds-nav" aria-label="控制台导航">
      <ConsoleSidebarNavItem
        v-for="item in CONSOLE_NAV_ITEMS"
        :key="item.id"
        :item="item"
        :active="isRouteActive(item.to)"
        :collapsed="collapsed"
      />
      <div class="ds-nav__foot">
        <NuxtLink
          v-for="link in footerLinks"
          :key="link.label"
          :to="link.to"
          class="hover:text-foreground"
        >
          {{ link.label }}
        </NuxtLink>
      </div>
    </nav>
  </div>
</template>
