<script setup lang="ts">
import { useTemplateRef, watch } from 'vue'
import { usePublicProfileDialog } from '~/composables/shared/usePublicProfileDialog'
import { useSecurityDialog } from '~/composables/shared/useSecurityDialog'

const route = useRoute()
const pageRef = useTemplateRef<HTMLElement>('page')
const { isOpen: securityDialogOpen } = useSecurityDialog()
const { isOpen: publicProfileDialogOpen } = usePublicProfileDialog()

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
    <SecurityDialog v-model:open="securityDialogOpen" />
    <PublicProfileShareDialog v-model:open="publicProfileDialogOpen" />
  </div>
</template>
