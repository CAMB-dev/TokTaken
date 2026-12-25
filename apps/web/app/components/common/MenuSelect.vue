<script setup lang="ts" generic="T extends string">
import { computed } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'

const props = defineProps<{
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
}>()

const model = defineModel<T>({ required: true })

const selectedLabel = computed(
  () => props.options.find((option) => option.value === model.value)?.label ?? '—'
)
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="ds-btn ds-btn--text pr-2 font-normal text-muted-foreground"
        :aria-label="`${label}：${selectedLabel}`"
      >
        {{ selectedLabel }}
        <GoogleIcon name="arrow_drop_down" :size="20" />
      </button>
    </DropdownMenuTrigger>
    <MenuPanel align="end">
      <MenuItem
        v-for="option in options"
        :key="option.value"
        :label="option.label"
        :selected="option.value === model"
        @select="model = option.value"
      />
    </MenuPanel>
  </DropdownMenu>
</template>
