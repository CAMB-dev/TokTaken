<script setup lang="ts">
import type { DeviceKind } from '@toktaken/shared'

export interface DeviceFormState {
  kind: DeviceKind
  name: string
  description: string
}

defineProps<{
  nameError: string | null
  disabled?: boolean
}>()

const form = defineModel<DeviceFormState>({ required: true })
</script>

<template>
  <div class="space-y-4">
    <div class="ds-field">
      <span class="ds-field__label">设备类型<i>*</i></span>
      <DeviceKindPicker v-model="form.kind" :disabled="disabled" />
    </div>

    <FormField
      id="device-name"
      v-slot="{ invalid, describedBy }"
      label="设备名称"
      required
      :error="nameError"
    >
      <input
        id="device-name"
        v-model="form.name"
        class="ds-input"
        placeholder="如：MacBook Pro M4 / 生产推理节点"
        maxlength="120"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        :disabled="disabled"
      >
    </FormField>

    <FormField id="device-description" label="备注">
      <textarea
        id="device-description"
        v-model="form.description"
        class="ds-textarea"
        rows="3"
        placeholder="可选：用途、所在环境或机房位置"
        maxlength="500"
        :disabled="disabled"
      />
    </FormField>
  </div>
</template>
