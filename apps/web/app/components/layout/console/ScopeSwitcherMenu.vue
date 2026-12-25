<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { NuxtLink } from '#components'
import { DropdownMenuItem } from '~/components/ui/dropdown-menu'
import { getOrganizationRoleLabel } from '~/lib/organization-utils'

defineProps<{
  activeScope: AnalyticsScopeRef | null
  personalScope: AnalyticsScopeRef | null
  organizationScopes: AnalyticsScopeRef[]
}>()

const emit = defineEmits<{ select: [scope: AnalyticsScopeRef] }>()

function isCurrent(active: AnalyticsScopeRef | null, scope: AnalyticsScopeRef): boolean {
  return active?.type === scope.type && active?.slug === scope.slug
}

const itemClass =
  'ds-scope-menu__item focus:bg-(--md-sys-color-surface-container-high) focus:text-(--md-sys-color-on-surface)'
</script>

<template>
  <MenuPanel
    align="start"
    class="ds-scope-menu w-[304px] rounded-(--md-sys-shape-corner-extra-large) bg-(--md-sys-color-surface-container-lowest) p-3 shadow-(--ds-elevation-popover)"
  >
    <div class="ds-scope-menu__head">
      <p class="ds-title-m">切换空间</p>
      <p class="ds-micro">每个空间的 Token 数据互相隔离</p>
    </div>

    <div class="ds-scope-menu__list">
      <DropdownMenuItem
        v-if="personalScope"
        :class="[itemClass, isCurrent(activeScope, personalScope) && 'is-current focus:bg-(--md-sys-color-secondary-container)']"
        @select="emit('select', personalScope)"
      >
        <span class="ds-scope-menu__icon">
          <GoogleIcon name="person" :size="20" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="ds-label-l block truncate">个人空间</span>
          <span class="ds-micro block truncate">{{ personalScope.slug }}</span>
        </span>
        <GoogleIcon
          v-if="isCurrent(activeScope, personalScope)"
          name="check_circle"
          :size="20"
          :filled="true"
          class="ds-scope-menu__check"
        />
      </DropdownMenuItem>

      <DropdownMenuItem
        v-for="org in organizationScopes"
        :key="org.slug"
        :class="[itemClass, isCurrent(activeScope, org) && 'is-current focus:bg-(--md-sys-color-secondary-container)']"
        @select="emit('select', org)"
      >
        <span class="ds-scope-menu__icon">
          <GoogleIcon name="corporate_fare" :size="20" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="ds-label-l block truncate">{{ org.name }}</span>
          <span class="ds-micro block truncate">{{ getOrganizationRoleLabel(org.role) }}</span>
        </span>
        <GoogleIcon
          v-if="isCurrent(activeScope, org)"
          name="check_circle"
          :size="20"
          :filled="true"
          class="ds-scope-menu__check"
        />
      </DropdownMenuItem>
    </div>

    <div class="ds-scope-menu__sep" />

    <DropdownMenuItem as-child class="focus:bg-transparent">
      <NuxtLink to="/organizations" class="ds-scope-menu__item ds-scope-menu__link">
        <span class="ds-scope-menu__icon">
          <GoogleIcon name="tune" :size="20" />
        </span>
        <span class="ds-label-l min-w-0 flex-1 truncate">管理空间</span>
        <GoogleIcon name="chevron_right" :size="20" class="ds-scope-menu__chevron" />
      </NuxtLink>
    </DropdownMenuItem>
  </MenuPanel>
</template>
