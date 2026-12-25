<script setup lang="ts">
import { computed } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

const props = defineProps<{
  label: string
  options: Array<{ value: string; label: string; sublabel?: string }>
  modelValue?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string | undefined] }>()

const selectedLabel = computed(
  () =>
    props.options.find((option) => option.value === props.modelValue)?.label ?? props.modelValue
)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        :class="['ds-chip max-w-[260px] pr-2', modelValue && 'is-on']"
        :aria-label="`${label}：${selectedLabel ?? '全部'}`"
      >
        <span class="truncate">{{ selectedLabel ?? label }}</span>
        <GoogleIcon name="arrow_drop_down" :size="18" />
      </button>
    </DropdownMenuTrigger>
    <MenuPanel class="max-h-80 max-w-80">
      <MenuItem
        :label="`全部${label}`"
        :selected="!modelValue"
        @select="emit('update:modelValue', undefined)"
      />
      <MenuDivider v-if="options.length > 0" />
      <MenuItem
        v-for="option in options"
        :key="option.value"
        :label="option.label"
        :sublabel="option.sublabel"
        :selected="option.value === modelValue"
        @select="emit('update:modelValue', option.value)"
      />
    </MenuPanel>
  </DropdownMenu>
</template>
