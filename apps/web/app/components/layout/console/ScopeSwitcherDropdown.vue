<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { getOrganizationRoleLabel } from '~/lib/organization-utils'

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
      <button
        type="button"
        class="ds-scope"
        :aria-label="`当前空间：${activeScopeLabel}`"
        :title="activeScopeLabel"
      >
        <span class="ds-scope__icon">
          <GoogleIcon :name="isOrganizationScope ? 'corporate_fare' : 'person'" :size="20" :filled="isOrganizationScope" />
        </span>
        <span class="ds-scope__text">
          <span class="ds-scope__eyebrow">当前空间</span>
          <span class="ds-scope__name">{{ activeScopeLabel }}</span>
        </span>
        <GoogleIcon name="unfold_more" :size="20" class="ds-scope__chevron" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel align="start" class="w-64">
      <MenuItem
        v-if="personalScope"
        icon="person"
        label="个人空间"
        :sublabel="personalScope.slug"
        :selected="isCurrentScope(personalScope)"
        @select="selectScope(personalScope)"
      />
      <MenuItem
        v-for="org in organizationScopes"
        :key="org.slug"
        icon="corporate_fare"
        :label="org.name"
        :sublabel="getOrganizationRoleLabel(org.role)"
        :selected="isCurrentScope(org)"
        @select="selectScope(org)"
      />
      <MenuDivider />
      <MenuItem icon="settings" label="管理空间" to="/organizations" />
    </MenuPanel>
  </DropdownMenu>
</template>
