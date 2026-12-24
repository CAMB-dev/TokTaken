<script setup lang="ts">
import { computed } from 'vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { cn } from '~/lib/utils'

export interface FilterDropdownOption {
  value: string
  label: string
  sublabel?: string
}

const props = defineProps<{
  label: string
  icon: string
  modelValue?: string
  options: FilterDropdownOption[]
  allLabel?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | undefined]
}>()

const selectedOption = computed(() =>
  props.options.find((opt) => opt.value === props.modelValue)
)
const displayText = computed(() => selectedOption.value?.label ?? props.modelValue ?? props.label)
const isActive = computed(() => Boolean(props.modelValue))
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        :class="
          cn(
            'inline-flex h-9 max-w-[200px] cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
            isActive
              ? 'border-primary/35 bg-sidebar-accent/70 text-sidebar-accent-foreground'
              : 'border-border/80 bg-background/70 text-foreground hover:bg-secondary/80'
          )
        "
      >
        <GoogleIcon :name="icon" :size="16" class="shrink-0 opacity-80" />
        <span class="truncate">{{ displayText }}</span>
        <GoogleIcon name="expand_more" :size="16" class="shrink-0 opacity-70" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" class="max-h-72 w-60 overflow-y-auto rounded-2xl p-1.5">
      <DropdownMenuLabel class="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
        按{{ label }}筛选
      </DropdownMenuLabel>
      <DropdownMenuItem
        class="cursor-pointer rounded-xl px-2.5 py-2 text-xs"
        @select="emit('update:modelValue', undefined)"
      >
        <span class="flex-1 truncate">{{ allLabel ?? `全部${label}` }}</span>
        <GoogleIcon v-if="!isActive" name="check_circle" :filled="true" :size="16" class="text-primary" />
      </DropdownMenuItem>
      <DropdownMenuSeparator v-if="options.length > 0" />
      <DropdownMenuItem
        v-for="option in options"
        :key="option.value"
        class="cursor-pointer rounded-xl px-2.5 py-2 text-xs"
        @select="emit('update:modelValue', option.value)"
      >
        <div class="min-w-0 flex-1">
          <div class="truncate font-medium text-foreground">
            {{ option.label }}
          </div>
          <div v-if="option.sublabel" class="truncate text-[11px] text-muted-foreground">
            {{ option.sublabel }}
          </div>
        </div>
        <GoogleIcon
          v-if="modelValue === option.value"
          name="check_circle"
          :filled="true"
          :size="16"
          class="shrink-0 text-primary"
        />
      </DropdownMenuItem>
      <div
        v-if="options.length === 0"
        class="px-2.5 py-3 text-center text-xs text-muted-foreground"
      >
        当前窗口暂无可选项
      </div>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
