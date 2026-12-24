<script setup lang="ts">
import { computed, ref } from 'vue'
import { Avatar, AvatarFallback, AvatarImage } from '~/components/ui/avatar'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { user } = useAuthSessionQuery()
const { activeScopeLabel } = useWorkspaceScope()
const searchQuery = ref('')

const quickActions = [
  { label: '个人与组织', to: '/organizations', keywords: '个人 组织 org workspace scope' },
  { label: '管理设备', to: '/devices', keywords: '设备 device key 密钥 电脑 mac 服务器 虚拟机' },
  { label: '登录与安全', to: '/security', keywords: '登录 安全 github logto 手机号 oauth' },
  { label: '查看存储状态', to: '#storage-status', keywords: '存储 postgres timescale doris health' },
] as const

const contactSubtitle = computed(
  () => user.value?.email ?? user.value?.phoneNumber ?? '已通过第三方安全身份验证'
)

const visibleActions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return quickActions
  const filtered = quickActions.filter(
    (item) => item.label.toLowerCase().includes(q) || item.keywords.includes(q)
  )
  return filtered.length > 0 ? filtered : quickActions
})

async function handleActionSelect(to: string) {
  if (to.startsWith('#')) {
    const el = document.querySelector(to)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  await navigateTo(to)
}

async function handleSearchSubmit() {
  const first = visibleActions.value[0]
  if (first) {
    await handleActionSelect(first.to)
  }
}
</script>

<template>
  <section class="flex flex-col items-center pt-5 pb-8 text-center sm:pt-8 sm:pb-10">
    <div class="relative flex flex-col items-center">
      <div
        class="rounded-full p-1 ring-2 ring-primary/55 ring-offset-2 ring-offset-background"
      >
        <Avatar class="size-24">
          <AvatarImage v-if="user?.avatarUrl" :src="user.avatarUrl" :alt="user.displayName" />
          <AvatarFallback class="bg-nav-blue text-2xl font-medium text-nav-blue-foreground">
            {{ user?.initials ?? 'TT' }}
          </AvatarFallback>
        </Avatar>
      </div>

      <NuxtLink
        to="/organizations"
        class="-mt-2.5 inline-flex items-center rounded-full border border-border/80 bg-card px-3 py-0.5 text-xs font-medium text-primary shadow-xs transition-colors hover:bg-accent"
      >
        {{ activeScopeLabel }}
      </NuxtLink>
    </div>

    <h1 class="mt-4 text-[28px] leading-9 font-normal tracking-tight text-foreground">
      {{ user?.displayName ?? 'TokTaken 用户' }}
    </h1>
    <p class="mt-1 text-[14px] text-muted-foreground">
      {{ contactSubtitle }}
    </p>

    <form class="mt-7 w-full max-w-xl" @submit.prevent="handleSearchSubmit">
      <label class="relative flex items-center">
        <GoogleIcon
          name="search"
          :size="20"
          class="pointer-events-none absolute left-4 text-muted-foreground"
        />
        <input
          v-model="searchQuery"
          type="search"
          placeholder="搜索项目、设备、Harness 或模型..."
          class="h-12 w-full rounded-full border border-border/75 bg-card pr-5 pl-12 text-sm text-foreground shadow-xs transition-shadow placeholder:text-muted-foreground focus:border-primary/50 focus:shadow-sm focus:outline-none"
        >
      </label>
    </form>

    <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
      <button
        v-for="action in visibleActions"
        :key="action.label"
        type="button"
        class="cursor-pointer rounded-lg border border-border/85 bg-transparent px-3.5 py-1.5 text-xs font-medium text-foreground/85 transition-colors hover:bg-card hover:text-foreground"
        @click="handleActionSelect(action.to)"
      >
        {{ action.label }}
      </button>
    </div>
  </section>
</template>
