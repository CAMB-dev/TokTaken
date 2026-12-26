<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import type { RouteLocationRaw } from 'vue-router'
import { NuxtLink } from '#components'
import { DropdownMenuItem } from '~/components/ui/dropdown-menu'
import { getOrganizationRoleLabel } from '~/lib/organization-utils'

defineProps<{
  activeScope: AnalyticsScopeRef | null
  personalScope: AnalyticsScopeRef | null
  organizationScopes: AnalyticsScopeRef[]
  resolveTarget: (scope: AnalyticsScopeRef) => RouteLocationRaw
}>()

function isCurrent(active: AnalyticsScopeRef | null, scope: AnalyticsScopeRef): boolean {
  return active?.type === scope.type && active?.slug === scope.slug
}
</script>

<template>
  <MenuPanel
    align="start"
    class="ds-scope-menu w-[312px] max-w-[calc(100vw-24px)] rounded-[22px] bg-(--md-sys-color-surface-container-lowest) p-2 shadow-(--ds-elevation-popover)"
  >
    <div class="ds-scope-menu__head">
      <p class="ds-title-m">切换视图</p>
    </div>

    <div class="ds-scope-menu__list">
      <DropdownMenuItem v-if="personalScope" as-child>
        <NuxtLink
          :to="resolveTarget(personalScope)"
          :class="['ds-scope-menu__item', isCurrent(activeScope, personalScope) && 'is-current']"
        >
          <span class="ds-scope-menu__icon">
            <GoogleIcon name="person" :size="20" />
          </span>
          <span class="ds-scope-menu__body">
            <span class="ds-label-l block truncate">个人视图</span>
            <span class="ds-micro block truncate">{{ personalScope.slug }}</span>
          </span>
          <GoogleIcon
            v-if="isCurrent(activeScope, personalScope)"
            name="check_circle"
            :size="20"
            :filled="true"
            class="ds-scope-menu__check"
          />
        </NuxtLink>
      </DropdownMenuItem>

      <DropdownMenuItem v-for="org in organizationScopes" :key="org.slug" as-child>
        <NuxtLink
          :to="resolveTarget(org)"
          :class="['ds-scope-menu__item', isCurrent(activeScope, org) && 'is-current']"
        >
          <span class="ds-scope-menu__icon">
            <GoogleIcon name="corporate_fare" :size="20" />
          </span>
          <span class="ds-scope-menu__body">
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
        </NuxtLink>
      </DropdownMenuItem>
    </div>

    <div class="ds-scope-menu__foot">
      <DropdownMenuItem as-child>
        <NuxtLink
          to="/organizations"
          class="ds-btn ds-btn--text ds-btn--sm ds-scope-menu__manage"
        >
          <GoogleIcon name="settings" :size="18" />
          <span>管理组织</span>
        </NuxtLink>
      </DropdownMenuItem>
    </div>
  </MenuPanel>
</template>
