<script setup lang="ts">
import type { ConsoleNavItem } from '~/lib/console-nav'
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { CONSOLE_NAV_ITEMS } from '~/lib/console-nav'
import {
  isScopeOrgManageRoute,
  isScopeOrgRankingsRoute,
  isScopeOrgTrendsRoute,
  isScopeOverviewRoute,
} from '~/lib/scope-routes'

const route = useRoute()
const navRef = useTemplateRef<HTMLElement>('nav')
const {
  isOrganizationScope,
  isOrganizationAdmin,
  scopeOverviewPath,
  scopeOrgTrendsPath,
  scopeOrgRankingsPath,
  scopeOrgManagePath,
} = useWorkspaceScope()

const navItems = computed<ConsoleNavItem[]>(() =>
  CONSOLE_NAV_ITEMS.filter((item) => {
    if (item.scope === 'personal' && isOrganizationScope.value) return false
    if (item.scope === 'organization' && !isOrganizationScope.value) return false
    if (item.adminOnly && !isOrganizationAdmin.value) return false
    return true
  }).map((item) => {
    if (item.id === 'overview') return { ...item, to: scopeOverviewPath.value }
    if (item.id === 'org-trends') return { ...item, to: scopeOrgTrendsPath.value ?? undefined }
    if (item.id === 'org-rankings') return { ...item, to: scopeOrgRankingsPath.value ?? undefined }
    if (item.id === 'org-manage') return { ...item, to: scopeOrgManagePath.value ?? undefined }
    return item
  })
)

function isRouteActive(path?: string): boolean {
  if (!path) return false
  return route.path === path || (path !== '/' && route.path.startsWith(`${path}/`))
}

function isNavItemActive(item: ConsoleNavItem): boolean {
  if (item.id === 'overview') return isScopeOverviewRoute(route.path)
  if (item.id === 'org-trends') return isScopeOrgTrendsRoute(route.path)
  if (item.id === 'org-rankings') return isScopeOrgRankingsRoute(route.path)
  if (item.id === 'org-manage') return isScopeOrgManageRoute(route.path)
  return isRouteActive(item.to)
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
        v-for="item in navItems"
        :key="item.id"
        :item="item"
        :active="isNavItemActive(item)"
      />

      <div class="ds-nav__divider" aria-hidden="true" />

      <NuxtLink
        to="/rankings"
        :class="['ds-nav__item ds-state', isRouteActive('/rankings') && 'is-active']"
        :aria-current="isRouteActive('/rankings') ? 'page' : undefined"
        aria-label="公开排行榜"
      >
        <span class="ds-nav__icon ds-tone-yellow">
          <GoogleIcon name="emoji_events" filled :size="20" />
        </span>
        <span class="ds-nav__label">公开排行榜</span>
      </NuxtLink>

      <NuxtLink
        to="/devices"
        :class="[
          'ds-nav__item ds-state min-[840px]:hidden',
          isRouteActive('/devices') ? 'is-active' : 'bg-card',
        ]"
        :aria-current="isRouteActive('/devices') ? 'page' : undefined"
        aria-label="开始收集 Token 数据"
      >
        <span class="ds-nav__icon ds-tone-green">
          <GoogleIcon name="devices" filled :size="20" />
        </span>
        <span class="ds-nav__label">开始收集</span>
      </NuxtLink>
    </nav>
    <div class="flex-none px-[10px] pt-2 pb-4 max-[839px]:hidden">
      <ConsoleSidebarDeviceCard :active="isRouteActive('/devices')" />
    </div>
  </div>
</template>
