<script setup lang="ts">
import type { DeviceSummary, RotateDeviceKeyResponse } from '@toktaken/shared'
import { computed, ref, watch } from 'vue'
import {
  useDeleteDeviceMutation,
  useRevokeDeviceMutation,
  useRotateDeviceKeyMutation,
} from '~/composables/mutations/useDeviceMutations'
import { formatDeviceError } from '~/lib/device-utils'

export type DeviceConfirmAction = 'rotate' | 'revoke' | 'delete'

const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  device: DeviceSummary | null
  action: DeviceConfirmAction | null
}>()

const emit = defineEmits<{
  rotated: [result: RotateDeviceKeyResponse]
}>()

const errorMessage = ref<string | null>(null)
const { mutateAsync: rotateKey, isPending: isRotating } = useRotateDeviceKeyMutation()
const { mutateAsync: revokeDevice, isPending: isRevoking } = useRevokeDeviceMutation()
const { mutateAsync: deleteDevice, isPending: isDeleting } = useDeleteDeviceMutation()

const isPending = computed(() => isRotating.value || isRevoking.value || isDeleting.value)

watch(open, (isOpen) => {
  if (isOpen) errorMessage.value = null
})

const copy = computed(() => {
  const name = props.device ? `「${props.device.name}」` : '该设备'
  if (props.action === 'rotate') {
    return {
      title: `轮换${name}的密钥？`,
      description: '旧密钥会立即失效，正在使用旧密钥的 Harness 需要更新为新密钥才能继续上报。',
      buttonLabel: '轮换密钥',
      pendingLabel: '轮换中…',
      danger: false,
    }
  }
  if (props.action === 'revoke') {
    return {
      title: `吊销设备${name}？`,
      description: '吊销后该设备密钥将永久停止接收上报且无法恢复，历史统计数据不受影响。',
      buttonLabel: '吊销设备',
      pendingLabel: '吊销中…',
      danger: true,
    }
  }
  return {
    title: `删除设备${name}？`,
    description: '删除后该设备、密钥以及该设备产生的全部历史统计记录将被永久清空且无法恢复。',
    buttonLabel: '删除设备',
    pendingLabel: '删除中…',
    danger: true,
  }
})

async function handleConfirm() {
  if (!props.device || !props.action) return
  errorMessage.value = null
  try {
    if (props.action === 'rotate') {
      const result = await rotateKey(props.device.id)
      open.value = false
      emit('rotated', result)
    } else if (props.action === 'revoke') {
      await revokeDevice(props.device.id)
      open.value = false
    } else {
      await deleteDevice(props.device.id)
      open.value = false
    }
  } catch (err) {
    errorMessage.value = formatDeviceError(err, '操作失败，请稍后重试')
  }
}
</script>

<template>
  <AppDialog v-model:open="open" :title="copy.title">
    <template #description>{{ copy.description }}</template>

    <InlineAlert v-if="errorMessage" class="mt-4">{{ errorMessage }}</InlineAlert>

    <div class="ds-modal__foot">
      <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
        取消
      </button>
      <button
        type="button"
        :class="['ds-btn ds-btn--filled', copy.danger && 'ds-btn--error']"
        :disabled="!device || isPending"
        @click="handleConfirm"
      >
        <SpinnerIcon v-if="isPending" />
        {{ isPending ? copy.pendingLabel : copy.buttonLabel }}
      </button>
    </div>
  </AppDialog>
</template>
