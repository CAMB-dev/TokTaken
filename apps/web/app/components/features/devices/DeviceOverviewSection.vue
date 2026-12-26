<script setup lang="ts">
import type {
  CreateDeviceResponse,
  DeviceSummary,
  RotateDeviceKeyResponse,
} from '@toktaken/shared'
import type { DeviceConfirmAction } from '~/components/features/devices/DeviceConfirmActionDialog.vue'
import type { DeviceStatusFilter } from '~/lib/device-utils'
import { computed, ref, watch } from 'vue'
import { useDevicesQuery } from '~/composables/queries/useDevicesQuery'
import { useWorkspaceScope } from '~/composables/shared/useWorkspaceScope'
import { DEVICE_STATUS_FILTERS, formatDeviceError } from '~/lib/device-utils'

const { activeScope, activeOrganizationId, activeScopeLabel, isOrganizationScope } =
  useWorkspaceScope()

const { devices, revokedCount, isInitialLoading, isLoadFailed, error, refetch } =
  useDevicesQuery(activeOrganizationId)

const canManage = computed(() => {
  if (!isOrganizationScope.value) return true
  const role = activeScope.value?.role
  return role === 'owner' || role === 'admin'
})

const statusFilter = ref<DeviceStatusFilter>('all')
watch(activeOrganizationId, () => {
  statusFilter.value = 'all'
})

const filteredDevices = computed(() => {
  if (statusFilter.value === 'all') return devices.value
  return devices.value.filter((device) => device.status === statusFilter.value)
})

const formOpen = ref(false)
const editingDevice = ref<DeviceSummary | null>(null)
const revealOpen = ref(false)
const revealedKey = ref<{ deviceName: string; deviceKey: string; mode: 'created' | 'rotated' }>({
  deviceName: '',
  deviceKey: '',
  mode: 'created',
})
const confirmOpen = ref(false)
const confirmTarget = ref<DeviceSummary | null>(null)
const confirmAction = ref<DeviceConfirmAction | null>(null)

const errorMessage = computed(() =>
  error.value ? formatDeviceError(error.value, '无法加载设备列表，请稍后重试') : undefined
)

function openCreate() {
  editingDevice.value = null
  formOpen.value = true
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

function handleCreated(result: CreateDeviceResponse) {
  revealedKey.value = { deviceName: result.device.name, deviceKey: result.deviceKey, mode: 'created' }
  revealOpen.value = true
}

function handleRotated(result: RotateDeviceKeyResponse) {
  revealedKey.value = { deviceName: result.device.name, deviceKey: result.deviceKey, mode: 'rotated' }
  revealOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <InlineAlert v-if="isOrganizationScope && !canManage" tone="info">
      你在当前组织为普通成员或只读角色，仅组织创建人或管理员可以注册与管理组织设备。
    </InlineAlert>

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

    <InlineAlert v-if="isLoadFailed">
      {{ errorMessage || '无法加载设备列表，请稍后重试' }}
      <template #action>
        <button type="button" class="ds-btn ds-btn--text ds-btn--sm" @click="refetch()">重试</button>
      </template>
    </InlineAlert>

    <DeviceCardGrid
      v-else
      :devices="filteredDevices"
      :scope-label="activeScopeLabel"
      :can-manage="canManage"
      :is-loading="isInitialLoading"
      @create="openCreate"
      @edit="openEdit"
      @rotate-key="(target) => openConfirm(target, 'rotate')"
      @revoke="(target) => openConfirm(target, 'revoke')"
      @delete="(target) => openConfirm(target, 'delete')"
    />

    <DeviceFormDialog
      v-model:open="formOpen"
      :device="editingDevice"
      :organization-id="activeOrganizationId"
      :scope-label="activeScopeLabel"
      @created="handleCreated"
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
