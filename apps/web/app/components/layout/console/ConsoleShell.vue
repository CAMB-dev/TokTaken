<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { useSettingsDialog } from '~/composables/shared/useSettingsDialog'

const route = useRoute()
const pageRef = useTemplateRef<HTMLElement>('page')
const { isOpen: settingsDialogOpen, activeTab: settingsActiveTab } = useSettingsDialog()

// 只有内容区滚动，切换页面时需要自己回到顶部
watch(
  () => route.path,
  () => pageRef.value?.scrollTo({ top: 0 })
)
</script>

<template>
  <div class="ds-shell h-dvh">
    <ConsoleTopbar />
    <ConsoleSidebar />
    <div class="ds-main">
      <main ref="page" class="ds-page">
        <div class="ds-page__inner">
          <slot />
        </div>
      </main>
    </div>
    <SettingsDialog
      v-model:open="settingsDialogOpen"
      v-model:active-tab="settingsActiveTab"
    />
    <OwnSharePosterDialog />
  </div>
</template>
