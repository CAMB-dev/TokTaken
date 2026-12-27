<script setup lang="ts">
import type { SettingsTabItem } from '~/components/features/settings/SettingsSidebar.vue'
import type { SettingsTabId } from '~/composables/shared/useSettingsDialog'
import { computed } from 'vue'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '~/components/ui/dialog'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'

const open = defineModel<boolean>('open', { required: true })
const activeTab = defineModel<SettingsTabId>('activeTab', { default: 'public-profile' })

const { user } = useAuthSessionQuery()

const tabs = computed<SettingsTabItem[]>(() => [
  {
    id: 'public-profile',
    label: '公开个人主页',
    icon: 'public',
    indicator: user.value?.isPublic ? 'success' : undefined,
  },
  {
    id: 'security',
    label: '安全性与登录',
    icon: 'lock',
  },
])

const activeSectionMeta = computed(() => {
  if (activeTab.value === 'security') {
    return {
      title: '安全性与登录',
      description: '查看当前登录会话与已绑定的登录方式。',
    }
  }
  return {
    title: '公开个人主页',
    description: '开启后，任何人可通过专属链接查看你的 Token 用量节律与模型偏好摘要。',
  }
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close-button="false"
      class="ds-dialog flex max-h-[86dvh] w-[calc(100vw-24px)] flex-col gap-0 overflow-hidden rounded-(--md-sys-shape-corner-extra-large) bg-card p-0 shadow-(--ds-elevation-popover) ring-0 sm:h-[560px] sm:max-w-[780px] sm:flex-row"
    >
      <SettingsSidebar
        :tabs="tabs"
        :active-tab="activeTab"
        @update:active-tab="activeTab = $event"
      >
        <template #mobile-close>
          <button
            type="button"
            class="ds-btn ds-btn--icon sm:hidden"
            aria-label="关闭设置"
            title="关闭设置"
            @click="open = false"
          >
            <GoogleIcon name="close" :size="20" />
          </button>
        </template>
      </SettingsSidebar>

      <section
        :id="`settings-panel-${activeTab}`"
        role="tabpanel"
        :aria-labelledby="`settings-tab-${activeTab}`"
        class="flex min-h-0 min-w-0 flex-1 flex-col bg-card"
      >
        <header class="flex shrink-0 items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div class="min-w-0">
            <DialogTitle class="ds-headline-s text-foreground">
              {{ activeSectionMeta.title }}
            </DialogTitle>
            <DialogDescription class="ds-caption mt-1 text-muted-foreground">
              {{ activeSectionMeta.description }}
            </DialogDescription>
          </div>
          <button
            type="button"
            class="ds-btn ds-btn--icon -mt-1 -mr-2 hidden shrink-0 sm:inline-flex"
            aria-label="关闭设置"
            title="关闭设置"
            @click="open = false"
          >
            <GoogleIcon name="close" :size="20" />
          </button>
        </header>

        <div class="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
          <SettingsPublicProfilePanel
            v-if="activeTab === 'public-profile'"
            @close="open = false"
          />
          <SettingsSecurityPanel
            v-else
            @close="open = false"
          />
        </div>
      </section>
    </DialogContent>
  </Dialog>
</template>
