<script setup lang="ts">
import type { DeviceKind } from '@toktaken/shared'
import { ref } from 'vue'

defineProps<{
  nameError: string | null
  busy: boolean
  approving: boolean
}>()

const emit = defineEmits<{
  approve: []
  deny: []
  clearNameError: []
}>()

const deviceName = defineModel<string>('deviceName', { required: true })
const deviceKind = defineModel<DeviceKind>('deviceKind', { required: true })
const nameInputRef = ref<HTMLInputElement | null>(null)

function focusNameInput() {
  nameInputRef.value?.focus()
}

defineExpose({ focusNameInput })
</script>

<template>
  <form class="mt-6 space-y-4" @submit.prevent="emit('approve')">
    <FormField
      id="authorize-device-name"
      v-slot="{ invalid, describedBy }"
      label="设备名称"
      required
      :error="nameError"
    >
      <input
        id="authorize-device-name"
        ref="nameInputRef"
        v-model="deviceName"
        class="ds-input"
        placeholder="如：MacBook Pro / 开发服务器"
        maxlength="120"
        :aria-invalid="invalid"
        :aria-describedby="describedBy"
        :disabled="busy"
        @input="emit('clearNameError')"
      >
    </FormField>

    <div class="ds-field">
      <span class="ds-field__label">设备类型<i>*</i></span>
      <DeviceKindPicker v-model="deviceKind" :disabled="busy" />
    </div>

    <div class="mt-8 flex flex-wrap justify-end gap-2 pt-2">
      <button type="button" class="ds-btn ds-btn--text" :disabled="busy" @click="emit('deny')">
        拒绝
      </button>
      <button type="submit" class="ds-btn ds-btn--filled" :disabled="busy">
        <SpinnerIcon v-if="approving" />
        {{ approving ? '正在授权…' : '授权并创建设备' }}
      </button>
    </div>
  </form>
</template>
