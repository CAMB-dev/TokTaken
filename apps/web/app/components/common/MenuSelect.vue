<script setup lang="ts" generic="T extends string">
import { computed } from 'vue'
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'

export interface MenuSelectOption<V extends string = string> {
  value: V
  label: string
}

const props = withDefaults(
  defineProps<{
    label: string
    options?: ReadonlyArray<MenuSelectOption<T>>
    groups?: ReadonlyArray<ReadonlyArray<MenuSelectOption<T>>>
    align?: 'start' | 'end'
    triggerVariant?: 'button' | 'plain' | 'header'
  }>(),
  {
    options: undefined,
    groups: undefined,
    align: 'end',
    triggerVariant: 'button',
  }
)

const model = defineModel<T>({ required: true })

const normalizedGroups = computed(() =>
  props.groups?.length ? props.groups : props.options?.length ? [props.options] : []
)

const selectedLabel = computed(
  () => normalizedGroups.value.flat().find((option) => option.value === model.value)?.label ?? '—'
)

const triggerClass = computed(() => {
  if (props.triggerVariant === 'header') {
    return 'inline-flex min-h-7 cursor-pointer items-center gap-0.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
  }
  if (props.triggerVariant === 'plain') {
    return 'inline-flex min-h-8 cursor-pointer items-center gap-1 py-1 text-sm font-normal text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'
  }
  return 'ds-btn ds-btn--text pr-2 font-normal text-muted-foreground'
})
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        :class="triggerClass"
        :aria-label="`${label}：${selectedLabel}`"
      >
        <span>{{ selectedLabel }}</span>
        <GoogleIcon name="arrow_drop_down" :size="triggerVariant === 'header' ? 18 : 20" />
      </button>
    </DropdownMenuTrigger>
    <MenuPanel :align="align" class="ds-select-menu">
      <div class="ds-select-menu__list">
        <template v-for="(group, groupIndex) in normalizedGroups" :key="groupIndex">
          <DropdownMenuSeparator v-if="groupIndex > 0" class="ds-select-menu__sep" />
          <DropdownMenuItem
            v-for="option in group"
            :key="option.value"
            :class="['ds-select-menu__item', option.value === model && 'is-current']"
            @select="model = option.value"
          >
            <span class="truncate">{{ option.label }}</span>
            <GoogleIcon
              v-if="option.value === model"
              name="check_circle"
              :size="18"
              :filled="true"
              class="ds-select-menu__check"
            />
          </DropdownMenuItem>
        </template>
      </div>
    </MenuPanel>
  </DropdownMenu>
</template>
