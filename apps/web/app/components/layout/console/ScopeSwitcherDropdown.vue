<script setup lang="ts">
import type { AnalyticsScopeRef } from '@toktaken/shared'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { resolveScopeSwitchTarget } from '~/lib/scope-routes'

const route = useRoute()
const {
  activeScope,
  activeScopeLabel,
  personalScope,
  organizationScopes,
  isOrganizationScope,
} = useWorkspaceScope()

function resolveTarget(scope: AnalyticsScopeRef) {
  return resolveScopeSwitchTarget(route.path, route.query, scope)
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="ds-scope"
        :aria-label="`当前视图：${activeScopeLabel}`"
        :title="activeScopeLabel"
      >
        <span class="ds-scope__icon">
          <GoogleIcon
            :name="isOrganizationScope ? 'corporate_fare' : 'person'"
            :size="20"
            :filled="isOrganizationScope"
          />
        </span>
        <span class="ds-scope__text">
          <span class="ds-scope__eyebrow">当前视图</span>
          <span class="ds-scope__name">{{ activeScopeLabel }}</span>
        </span>
        <GoogleIcon name="unfold_more" :size="20" class="ds-scope__chevron" />
      </button>
    </DropdownMenuTrigger>

    <ScopeSwitcherMenu
      :active-scope="activeScope"
      :personal-scope="personalScope"
      :organization-scopes="organizationScopes"
      :resolve-target="resolveTarget"
    />
  </DropdownMenu>
</template>
