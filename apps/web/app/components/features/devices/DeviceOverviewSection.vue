<script setup lang="ts">
import type {
  DeviceSummary,
  RotateDeviceKeyResponse,
} from '@toktaken/shared'
import type { DeviceConfirmAction } from '~/components/features/devices/DeviceConfirmActionDialog.vue'
import type { DeviceStatusFilter } from '~/lib/device-utils'
import { computed, ref } from 'vue'
import { useCliVersionQuery } from '~/composables/queries/useCliVersionQuery'
import { useDevicesQuery } from '~/composables/queries/useDevicesQuery'
import { DEVICE_STATUS_FILTERS, formatDeviceError } from '~/lib/device-utils'

// 后端与共享类型保留组织级设备能力；当前 UI 仅开放个人设备管理，暂不随视图切换组织设备列表
const PERSONAL_SCOPE_LABEL = '个人视图'

const { devices, revokedCount, isInitialLoading, isLoadFailed, error, refetch } =
  useDevicesQuery(null)
const { latestCliVersion } = useCliVersionQuery()

const statusFilter = ref<DeviceStatusFilter>('all')

const filteredDevices = computed(() => {
  if (statusFilter.value === 'all') return devices.value
  return devices.value.filter((device) => device.status === statusFilter.value)
})

const connectOpen = ref(false)
const formOpen = ref(false)
const editingDevice = ref<DeviceSummary | null>(null)
const revealOpen = ref(false)
const revealedKey = ref<{ deviceName: string; deviceKey: string; mode: 'created' | 'rotated' }>({
  deviceName: '',
  deviceKey: '',
  mode: 'rotated',
})
const confirmOpen = ref(false)
const confirmTarget = ref<DeviceSummary | null>(null)
const confirmAction = ref<DeviceConfirmAction | null>(null)

const errorMessage = computed(() =>
  error.value ? formatDeviceError(error.value, '无法加载设备列表，请稍后重试') : undefined
)

function openCreate() {
  connectOpen.value = true
}

function openEdit(device: DeviceSummary) {
  editingDevice.value = device
  formOpen.value = true
}

function openConfirm(device: DeviceSummary, action: DeviceConfirmAction) {
  confirmTarget.value = device
  confirmAction.value = action
  confirmOpen.value = true
}

function handleRotated(result: RotateDeviceKeyResponse) {
  revealedKey.value = { deviceName: result.device.name, deviceKey: result.deviceKey, mode: 'rotated' }
  revealOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <div v-if="revokedCount > 0" class="flex items-center justify-end">
      <div
        class="inline-flex items-center rounded-full bg-(--md-sys-color-surface-container-lowest) p-0.5"
        role="group"
        aria-label="按设备状态筛选"
      >
        <button
          v-for="option in DEVICE_STATUS_FILTERS"
          :key="option.value"
          type="button"
          :aria-pressed="statusFilter === option.value"
          :class="[
            'h-7 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            statusFilter === option.value
              ? 'bg-(--md-sys-color-secondary-container) text-(--md-sys-color-on-secondary-container)'
              : 'text-muted-foreground hover:text-foreground',
          ]"
          @click="statusFilter = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <div class="grid items-start gap-5 @min-[1100px]/page:grid-cols-12">
      <div class="min-w-0 @min-[1100px]/page:col-span-8 @min-[1600px]/page:col-span-9">
        <InlineAlert v-if="isLoadFailed">
          {{ errorMessage || '无法加载设备列表，请稍后重试' }}
          <template #action>
            <button type="button" class="ds-btn ds-btn--text ds-btn--sm" @click="refetch()">重试</button>
          </template>
        </InlineAlert>

        <DeviceCardGrid
          v-else
          :devices="filteredDevices"
          :scope-label="PERSONAL_SCOPE_LABEL"
          :can-manage="true"
          :is-loading="isInitialLoading"
          :latest-cli-version="latestCliVersion"
          @create="openCreate"
          @edit="openEdit"
          @rotate-key="(target) => openConfirm(target, 'rotate')"
          @revoke="(target) => openConfirm(target, 'revoke')"
          @delete="(target) => openConfirm(target, 'delete')"
        />
      </div>

      <DeviceCliGuideCard
        class="min-w-0 @min-[1100px]/page:sticky @min-[1100px]/page:top-4 @min-[1100px]/page:col-span-4 @min-[1600px]/page:col-span-3"
        @open-connect="openCreate"
      />
    </div>

    <DeviceConnectDialog
      v-model:open="connectOpen"
      @closed="refetch()"
    />
    <DeviceFormDialog
      v-model:open="formOpen"
      :device="editingDevice"
      :organization-id="null"
      :scope-label="PERSONAL_SCOPE_LABEL"
    />
    <DeviceKeyRevealDialog
      v-model:open="revealOpen"
      :device-name="revealedKey.deviceName"
      :device-key="revealedKey.deviceKey"
      :mode="revealedKey.mode"
    />
    <DeviceConfirmActionDialog
      v-model:open="confirmOpen"
      :device="confirmTarget"
      :action="confirmAction"
      @rotated="handleRotated"
    />
  </div>
</template>
