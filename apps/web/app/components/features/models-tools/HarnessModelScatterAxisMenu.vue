<script setup lang="ts">
import type {
  ScatterAxisMetric,
  ScatterScaleMode,
  ScatterSizeMetric,
} from '~/lib/models-tools-scatter'
import { computed, ref } from 'vue'
import { DropdownMenu, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import {
  SCATTER_AXIS_OPTIONS,
  SCATTER_SIZE_OPTIONS,
} from '~/lib/models-tools-scatter'

export type ScatterDimensionTab = 'y' | 'x' | 'size'

const props = withDefaults(
  defineProps<{
    initialTab: ScatterDimensionTab
    triggerLabel: string
    label: string
    align?: 'start' | 'end'
  }>(),
  { align: 'start' }
)

const xMetric = defineModel<ScatterAxisMetric>('xMetric', { required: true })
const yMetric = defineModel<ScatterAxisMetric>('yMetric', { required: true })
const sizeMetric = defineModel<ScatterSizeMetric>('sizeMetric', { required: true })
const scaleMode = defineModel<ScatterScaleMode>('scaleMode', { required: true })

const activeTab = ref<ScatterDimensionTab>(props.initialTab)

const TABS: ReadonlyArray<{ id: ScatterDimensionTab; label: string }> = [
  { id: 'y', label: '纵轴 (Y)' },
  { id: 'x', label: '横轴 (X)' },
  { id: 'size', label: '气泡大小' },
]

const currentOptions = computed(() =>
  activeTab.value === 'size' ? SCATTER_SIZE_OPTIONS : SCATTER_AXIS_OPTIONS
)

const activeValue = computed(() => {
  if (activeTab.value === 'x') return xMetric.value
  if (activeTab.value === 'y') return yMetric.value
  return sizeMetric.value
})

function onOpenChange(open: boolean) {
  if (open) activeTab.value = props.initialTab
}

function selectOption(value: string) {
  if (activeTab.value === 'x') {
    xMetric.value = value as ScatterAxisMetric
  } else if (activeTab.value === 'y') {
    yMetric.value = value as ScatterAxisMetric
  } else {
    sizeMetric.value = value as ScatterSizeMetric
  }
}

function swapAxes() {
  const prevX = xMetric.value
  xMetric.value = yMetric.value
  yMetric.value = prevX
}
</script>

<template>
  <DropdownMenu @update:open="onOpenChange">
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="inline-flex min-h-7 cursor-pointer items-center gap-0.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :aria-label="label"
      >
        <span>{{ triggerLabel }}</span>
        <GoogleIcon name="arrow_drop_down" :size="18" />
      </button>
    </DropdownMenuTrigger>

    <MenuPanel :align="align" class="ds-select-menu ds-select-menu--tall w-[264px]">
      <div
        class="mx-1 flex items-center border-b border-(--md-sys-color-outline-variant)/50"
        role="tablist"
        aria-label="散点图维度类别"
      >
        <button
          v-for="tab in TABS"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          class="relative flex-1 cursor-pointer px-1.5 py-2 text-xs transition-colors"
          :class="
            activeTab === tab.id
              ? 'font-medium text-primary'
              : 'font-normal text-muted-foreground hover:text-foreground'
          "
          @mousedown.prevent
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
          <span
            v-if="activeTab === tab.id"
            class="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-primary"
            aria-hidden="true"
          />
        </button>
      </div>

      <div :key="activeTab" class="ds-select-menu__list mt-1.5 min-h-[264px]" role="listbox">
        <button
          v-for="option in currentOptions"
          :key="`${activeTab}:${option.value}`"
          type="button"
          role="option"
          :aria-selected="option.value === activeValue"
          :class="['ds-select-menu__option', option.value === activeValue && 'is-current']"
          @mousedown.prevent
          @click="selectOption(option.value)"
        >
          <span class="truncate">{{ option.label }}</span>
          <GoogleIcon
            v-if="option.value === activeValue"
            name="check_circle"
            :size="18"
            :filled="true"
            class="ds-select-menu__check"
          />
        </button>
      </div>

      <div class="mx-1 mt-1.5 flex items-center justify-between gap-2 border-t border-(--md-sys-color-outline-variant)/50 px-2 pt-2 pb-1">
        <div class="inline-flex items-center gap-2 text-xs">
          <span class="text-muted-foreground">刻度</span>
          <button
            type="button"
            class="cursor-pointer transition-colors"
            :class="
              scaleMode === 'linear'
                ? 'font-medium text-primary'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="scaleMode = 'linear'"
          >
            线性
          </button>
          <span class="text-muted-foreground/40" aria-hidden="true">/</span>
          <button
            type="button"
            class="cursor-pointer transition-colors"
            :class="
              scaleMode === 'log'
                ? 'font-medium text-primary'
                : 'text-muted-foreground hover:text-foreground'
            "
            @click="scaleMode = 'log'"
          >
            对数
          </button>
        </div>

        <button
          type="button"
          class="inline-flex cursor-pointer items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          title="对调横纵坐标轴"
          @click="swapAxes"
        >
          <GoogleIcon name="swap_horiz" :size="16" />
          <span>交换轴</span>
        </button>
      </div>
    </MenuPanel>
  </DropdownMenu>
</template>
