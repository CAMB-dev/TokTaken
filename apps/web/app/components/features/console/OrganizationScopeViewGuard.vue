<script setup lang="ts">
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const props = withDefaults(
  defineProps<{
    loadingVariant?: 'overview' | 'analytics'
  }>(),
  {
    loadingVariant: 'overview',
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
  }
})

const isWaitingForScope = computed(
  () => !resolvedOrganization.value && (isPending.value || isFetching.value)
)
</script>

<template>
  <template v-if="isWaitingForScope">
    <AnalyticsSkeleton v-if="props.loadingVariant === 'analytics'" />
    <div v-else class="space-y-5">
      <OverviewKpiSkeleton />
      <OverviewChartsSkeleton />
    </div>
  </template>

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
