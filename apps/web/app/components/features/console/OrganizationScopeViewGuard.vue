<script setup lang="ts">
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { isOrganizationAdminScope } from '~/lib/scope-routes'

const props = withDefaults(
  defineProps<{
    requireAdmin?: boolean
  }>(),
  {
    requireAdmin: false,
  }
)

const { isPending, isFetching } = useAuthSessionQuery()
const { routeOrganizationSlug, routeOrganizationScope } = useWorkspaceScope()

const resolvedOrganization = computed(() => {
  const scope = routeOrganizationScope.value
  if (!scope || scope.type !== 'organization') return null
  const id = Number(scope.id)
  if (!Number.isInteger(id) || id <= 0) return null
  return {
    id,
    name: scope.name,
    slug: scope.slug,
    isAdmin: isOrganizationAdminScope(scope),
  }
})

const isWaitingForScope = computed(
  () => !resolvedOrganization.value && (isPending.value || isFetching.value)
)

const isPermissionDenied = computed(() =>
  Boolean(props.requireAdmin && resolvedOrganization.value && !resolvedOrganization.value.isAdmin)
)
</script>

<template>
  <template v-if="isWaitingForScope">
    <OverviewKpiSkeleton />
  </template>

  <div v-else-if="isPermissionDenied && resolvedOrganization" class="ds-card">
    <EmptyState
      icon="lock"
      title="需要组织管理员权限"
      :description="`仅「${resolvedOrganization.name}」的创建人或管理员可以管理成员、角色与邀请链接。`"
    >
      <NuxtLink
        :to="`/org/${encodeURIComponent(resolvedOrganization.slug)}`"
        class="ds-btn ds-btn--filled"
      >
        返回组织总览
      </NuxtLink>
    </EmptyState>
  </div>

  <slot
    v-else-if="resolvedOrganization"
    :organization-id="resolvedOrganization.id"
    :organization-name="resolvedOrganization.name"
    :organization-slug="resolvedOrganization.slug"
  />

  <div v-else class="ds-card">
    <EmptyState
      icon="corporate_fare"
      title="无法打开这个组织视图"
      :description="
        routeOrganizationSlug
          ? `未找到标识为「${routeOrganizationSlug}」的组织，或你尚未加入该组织。`
          : '该组织不存在，或你没有访问权限。'
      "
    >
      <div class="flex flex-wrap justify-center gap-3">
        <NuxtLink to="/" class="ds-btn ds-btn--filled">返回个人视图</NuxtLink>
        <NuxtLink to="/organizations" class="ds-btn ds-btn--tonal">查看组织列表</NuxtLink>
      </div>
    </EmptyState>
  </div>
</template>
