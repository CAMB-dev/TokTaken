<script setup lang="ts">
import type { DeviceSummary } from '@toktaken/shared'
import { compareSemverVersions } from '@toktaken/shared'
import { computed } from 'vue'
import {
  formatDeviceClientVersion,
  formatDeviceLastSeen,
  getDeviceKindOption,
} from '~/lib/device-utils'

const props = defineProps<{
  device: DeviceSummary
  canManage: boolean
  busy?: boolean
  latestCliVersion?: string | null
}>()

const emit = defineEmits<{
  edit: [device: DeviceSummary]
  rotateKey: [device: DeviceSummary]
  revoke: [device: DeviceSummary]
  delete: [device: DeviceSummary]
}>()

const isActive = computed(() => props.device.status === 'active')
const kindOption = computed(() => getDeviceKindOption(props.device.kind))

const lastSeenLabel = computed(() => {
  const formatted = formatDeviceLastSeen(props.device.lastSeenAt)
  return props.device.lastSeenAt ? `最近上报 ${formatted}` : formatted
})

const clientVersionLabel = computed(() => formatDeviceClientVersion(props.device.clientVersion))

const hasCliUpdate = computed(() => {
  if (!isActive.value || !props.device.clientVersion || !props.latestCliVersion) return false
  return compareSemverVersions(props.device.clientVersion, props.latestCliVersion) === -1
})

const clientVersionTitle = computed(() => {
  if (!props.device.clientVersion) return '该设备尚未上报 Harness CLI 版本'
  if (hasCliUpdate.value && props.latestCliVersion) {
    return `Harness CLI v${props.device.clientVersion} · 最新版本 v${props.latestCliVersion}`
  }
  return `Harness CLI v${props.device.clientVersion}`
})
</script>

<template>
  <article
    :class="[
      'ds-card ds-card--pad flex min-h-[208px] flex-col justify-between pt-[18px]',
      !isActive && 'opacity-75',
    ]"
  >
    <div>
      <header class="flex items-start justify-between gap-2">
        <div class="flex min-w-0 items-center gap-3">
          <ToneIcon :name="kindOption.icon" :tone="isActive ? 'green' : 'blue'" />
          <div class="min-w-0">
            <h2 class="ds-title-m truncate" :title="device.name">{{ device.name }}</h2>
            <p class="ds-micro truncate text-muted-foreground">{{ kindOption.label }}</p>
          </div>
        </div>
        <DeviceActionMenu
          v-if="canManage"
          class="-mt-1 -mr-2 shrink-0"
          :device="device"
          :busy="busy"
          @edit="emit('edit', $event)"
          @rotate-key="emit('rotateKey', $event)"
          @revoke="emit('revoke', $event)"
          @delete="emit('delete', $event)"
        />
      </header>

      <div class="mt-4 space-y-1.5">
        <p class="ds-caption ds-num flex items-center gap-1.5 text-muted-foreground">
          <GoogleIcon name="key" :size="16" class="shrink-0 text-(--md-sys-color-outline)" />
          <span class="truncate">{{ device.keyPrefix }}…</span>
        </p>
        <p class="ds-caption ds-num flex items-center gap-1.5 text-muted-foreground">
          <GoogleIcon name="terminal" :size="16" class="shrink-0 text-(--md-sys-color-outline)" />
          <span
            class="truncate"
            :class="!device.clientVersion && 'text-(--md-sys-color-outline)'"
            :title="clientVersionTitle"
          >
            {{ clientVersionLabel }}
          </span>
          <span
            v-if="hasCliUpdate"
            class="inline-flex shrink-0 items-center rounded-full bg-(--ds-warning-container) px-1.5 py-0.5 text-[11px] font-medium leading-none text-(--ds-on-warning-container)"
            :title="clientVersionTitle"
          >
            可更新
          </span>
        </p>
        <p
          v-if="device.description"
          class="ds-micro line-clamp-2 whitespace-pre-line text-(--md-sys-color-outline)"
          :title="device.description"
        >
          {{ device.description }}
        </p>
      </div>
    </div>

    <footer
      class="mt-4 flex items-center justify-between gap-2 border-t border-(--md-sys-color-outline-variant)/45 pt-3"
    >
      <StatusBadge
        class="shrink-0"
        :label="isActive ? '使用中' : '已吊销'"
        :tone="isActive ? 'success' : 'neutral'"
      />
      <span class="ds-micro ds-num truncate text-(--md-sys-color-outline)" :title="lastSeenLabel">
        {{ lastSeenLabel }}
      </span>
    </footer>
  </article>
</template>
