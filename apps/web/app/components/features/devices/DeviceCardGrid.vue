<script setup lang="ts">
import type { DeviceSummary } from '@toktaken/shared'
import { computed } from 'vue'
import { DEVICE_CREATE_FIRST_THRESHOLD } from '~/lib/device-utils'

const props = defineProps<{
  devices: DeviceSummary[]
  scopeLabel: string
  canManage: boolean
  isLoading: boolean
  latestCliVersion?: string | null
}>()

const emit = defineEmits<{
  create: []
  edit: [device: DeviceSummary]
  rotateKey: [device: DeviceSummary]
  revoke: [device: DeviceSummary]
  delete: [device: DeviceSummary]
}>()

const showCreateFirst = computed(
  () => props.canManage && props.devices.length >= DEVICE_CREATE_FIRST_THRESHOLD
)
const showCreateLast = computed(() => props.canManage && !showCreateFirst.value)
</script>

<template>
  <div
    v-if="isLoading"
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1600px]/page:grid-cols-3 @min-[2200px]/page:grid-cols-4"
    aria-busy="true"
    aria-label="正在加载设备"
  >
    <div v-for="index in 3" :key="index" class="ds-card ds-card--pad min-h-[208px] space-y-4">
      <div class="flex items-center gap-3">
        <div class="ds-skeleton h-9 w-9 rounded-full" />
        <div class="flex-1 space-y-2">
          <div class="ds-skeleton h-4 w-28" />
          <div class="ds-skeleton h-3 w-20" />
        </div>
      </div>
      <div class="ds-skeleton h-4 w-40" />
    </div>
  </div>

  <div v-else-if="!canManage && devices.length === 0" class="ds-card">
    <EmptyState icon="devices" title="暂无已注册设备" description="当前组织空间还没有注册任何设备。" />
  </div>

  <div
    v-else
    class="grid gap-5 @min-[700px]/page:grid-cols-2 @min-[1600px]/page:grid-cols-3 @min-[2200px]/page:grid-cols-4"
  >
    <DeviceCreateCard v-if="showCreateFirst" :scope-label="scopeLabel" @click="emit('create')" />
    <DeviceCard
      v-for="device in devices"
      :key="device.id"
      :device="device"
      :can-manage="canManage"
      :latest-cli-version="latestCliVersion"
      @edit="emit('edit', $event)"
      @rotate-key="emit('rotateKey', $event)"
      @revoke="emit('revoke', $event)"
      @delete="emit('delete', $event)"
    />
    <DeviceCreateCard v-if="showCreateLast" :scope-label="scopeLabel" @click="emit('create')" />
  </div>
</template>
