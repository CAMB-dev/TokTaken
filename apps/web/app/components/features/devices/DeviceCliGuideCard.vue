<script setup lang="ts">
import type { DeviceCliCommandMode } from '~/lib/device-utils'
import { computed, ref } from 'vue'
import { buildDeviceCliCommands } from '~/lib/device-utils'

const emit = defineEmits<{
  openConnect: []
}>()

const MODE_OPTIONS: ReadonlyArray<{ value: DeviceCliCommandMode; label: string }> = [
  { value: 'npx', label: 'npx' },
  { value: 'global', label: '全局安装' },
]

const runtimeConfig = useRuntimeConfig()
const mode = ref<DeviceCliCommandMode>('npx')

const commands = computed(() =>
  buildDeviceCliCommands(runtimeConfig.public.apiBaseUrl, mode.value)
)
</script>

<template>
  <aside
    class="ds-card ds-card--pad flex flex-col"
    aria-label="CLI 工具使用说明"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <HarnessAvatarGroup />

      <div
        class="inline-flex shrink-0 items-center rounded-full bg-(--md-sys-color-surface-container-low) p-0.5"
        role="group"
        aria-label="切换 CLI 运行方式"
      >
        <button
          v-for="option in MODE_OPTIONS"
          :key="option.value"
          type="button"
          :aria-pressed="mode === option.value"
          :class="[
            'h-7 cursor-pointer rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            mode === option.value
              ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="mode = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <header class="mt-4">
      <h2 class="text-[20px] leading-[26px] font-medium tracking-[-0.01em] text-foreground">
        CLI 使用指南
      </h2>
      <p class="ds-caption mt-1 text-muted-foreground">
        终端快速完成设备授权、插件管理与历史会话同步
      </p>
    </header>

    <div
      class="mt-4 grid gap-3 @min-[700px]/page:grid-cols-3 @min-[1100px]/page:grid-cols-1"
    >
      <DeviceCliCommandItem
        v-for="item in commands"
        :key="`${mode}-${item.id}`"
        :item="item"
      />
    </div>

    <footer class="mt-3 flex justify-end">
      <button
        type="button"
        class="ds-btn ds-btn--text ds-btn--sm -mr-2"
        @click="emit('openConnect')"
      >
        <span>查看接入步骤</span>
        <GoogleIcon name="chevron_right" :size="18" />
      </button>
    </footer>
  </aside>
</template>
