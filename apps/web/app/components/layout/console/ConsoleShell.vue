<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { useTemplateRef, watch } from 'vue'

const route = useRoute()
const navCollapsed = useLocalStorage('toktaken-nav-collapsed', false)
const pageRef = useTemplateRef<HTMLElement>('page')

// 只有内容区滚动，切换页面时需要自己回到顶部
watch(
  () => route.path,
  () => pageRef.value?.scrollTo({ top: 0 })
)
</script>

<template>
  <div :class="['ds-shell h-dvh', navCollapsed && 'is-collapsed']">
    <ConsoleTopbar :nav-collapsed="navCollapsed" @toggle-nav="navCollapsed = !navCollapsed" />
    <ConsoleSidebar :collapsed="navCollapsed" />
    <div class="ds-main">
      <main ref="page" class="ds-page">
        <div class="ds-page__inner">
          <slot />
        </div>
      </main>
    </div>
  </div>
</template>
