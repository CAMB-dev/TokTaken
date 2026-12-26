<script setup lang="ts">
import type { CreateDeviceResponse, DeviceKind, DeviceSummary } from '@toktaken/shared'
import type { DeviceFormState } from '~/components/features/devices/DeviceFormFields.vue'
import { computed, ref, watch } from 'vue'
import {
  useCreateDeviceMutation,
  useUpdateDeviceMutation,
} from '~/composables/mutations/useDeviceMutations'
import { formatDeviceError } from '~/lib/device-utils'

const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(
  defineProps<{
    device?: DeviceSummary | null
    defaultKind?: DeviceKind
    organizationId?: number | null
    scopeLabel: string
  }>(),
  {
    device: null,
    defaultKind: 'mac',
    organizationId: null,
  }
)

const emit = defineEmits<{
  created: [result: CreateDeviceResponse]
  updated: [device: DeviceSummary]
}>()

const form = ref<DeviceFormState>({
  kind: 'mac',
  name: '',
  description: '',
})
const nameError = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

const { mutateAsync: createDevice, isPending: isCreating } = useCreateDeviceMutation()
const { mutateAsync: updateDevice, isPending: isUpdating } = useUpdateDeviceMutation()

const isEditMode = computed(() => Boolean(props.device))
const isPending = computed(() => isCreating.value || isUpdating.value)
const dialogTitle = computed(() => (isEditMode.value ? '编辑设备信息' : '注册设备'))
const dialogDescription = computed(() =>
  isEditMode.value
    ? '修改设备类型、名称或备注，不会影响现有密钥与历史统计数据。'
    : `将在「${props.scopeLabel}」下创建一台新设备，并生成一次性专属上报密钥。`
)

watch(open, (isOpen) => {
  if (!isOpen) return
  nameError.value = null
  errorMessage.value = null
  form.value = props.device
    ? {
        kind: props.device.kind,
        name: props.device.name,
        description: props.device.description ?? '',
      }
    : { kind: props.defaultKind, name: '', description: '' }
})

async function handleSubmit() {
  nameError.value = null
  errorMessage.value = null
  const trimmedName = form.value.name.trim()

  if (!trimmedName) {
    nameError.value = '请输入设备名称'
    document.getElementById('device-name')?.focus()
    return
  }
  if (trimmedName.length > 120) {
    nameError.value = '设备名称不能超过 120 个字符'
    document.getElementById('device-name')?.focus()
    return
  }

  const description = form.value.description.trim() || null

  try {
    if (props.device) {
      const updated = await updateDevice({
        id: props.device.id,
        payload: { name: trimmedName, kind: form.value.kind, description },
      })
      open.value = false
      emit('updated', updated)
    } else {
      const created = await createDevice({
        name: trimmedName,
        kind: form.value.kind,
        description,
        ...(props.organizationId ? { organizationId: props.organizationId } : {}),
      })
      open.value = false
      emit('created', created)
    }
  } catch (err) {
    errorMessage.value = formatDeviceError(
      err,
      isEditMode.value ? '保存设备信息失败，请稍后重试' : '注册设备失败，请稍后重试'
    )
  }
}
</script>

<template>
  <AppDialog v-model:open="open" :title="dialogTitle">
    <template #description>{{ dialogDescription }}</template>

    <form class="mt-5 space-y-4" novalidate @submit.prevent="handleSubmit">
      <InlineAlert v-if="errorMessage">{{ errorMessage }}</InlineAlert>

      <DeviceFormFields v-model="form" :name-error="nameError" :disabled="isPending" />

      <div class="ds-modal__foot">
        <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
          取消
        </button>
        <button type="submit" class="ds-btn ds-btn--filled" :disabled="isPending">
          <SpinnerIcon v-if="isPending" />
          {{ isPending ? (isEditMode ? '保存中…' : '注册中…') : isEditMode ? '保存' : '注册设备' }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>
