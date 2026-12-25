<script setup lang="ts">
import type { Tone } from '~/lib/tones'
import { computed } from 'vue'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'

const { activeScopeLabel, organizationScopes } = useWorkspaceScope()

const shortcuts = computed<
  Array<{ to: string; icon: string; tone: Tone; title: string; detail: string }>
>(() => [
  {
    to: '/organizations',
    icon: 'groups',
    tone: 'pink',
    title: '个人与组织',
    detail: `当前空间：${activeScopeLabel.value}，已加入 ${organizationScopes.value.length} 个组织`,
  },
  {
    to: '/devices',
    icon: 'devices',
    tone: 'green',
    title: '设备与密钥',
    detail: '查看支持的设备类型和接入步骤',
  },
  {
    to: '/security',
    icon: 'lock',
    tone: 'cyan',
    title: '安全性与登录',
    detail: '查看已绑定的登录方式，退出当前会话',
  },
])
</script>

<template>
  <section class="pt-5" aria-labelledby="shortcut-title">
    <h2 id="shortcut-title" class="ds-grouptitle">账号与接入</h2>
    <div class="grid gap-5 @min-[1100px]/page:grid-cols-3">
      <NuxtLink
        v-for="item in shortcuts"
        :key="item.to"
        :to="item.to"
        class="ds-card ds-state flex items-center gap-4 p-5"
      >
        <ToneIcon :name="item.icon" :tone="item.tone" />
        <span class="min-w-0 flex-1">
          <span class="ds-title-s block">{{ item.title }}</span>
          <span class="ds-micro block">{{ item.detail }}</span>
        </span>
        <GoogleIcon name="chevron_right" :size="20" class="text-muted-foreground" />
      </NuxtLink>
    </div>
  </section>
</template>
