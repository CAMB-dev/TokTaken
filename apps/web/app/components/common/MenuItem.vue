<script setup lang="ts">
import { NuxtLink } from '#components'
import { DropdownMenuItem } from '~/components/ui/dropdown-menu'

withDefaults(
  defineProps<{
    label: string
    sublabel?: string
    icon?: string
    to?: string
    danger?: boolean
    selected?: boolean
    disabled?: boolean
  }>(),
  { sublabel: undefined, icon: undefined, to: undefined }
)

const emit = defineEmits<{ select: [] }>()
</script>

<template>
  <DropdownMenuItem
    :as-child="Boolean(to)"
    :disabled="disabled"
    :variant="danger ? 'destructive' : 'default'"
    class="min-h-10 cursor-pointer gap-3 rounded-none py-1.5 pr-4 pl-3 text-sm"
    @select="emit('select')"
  >
    <component :is="to ? NuxtLink : 'div'" :to="to" class="flex w-full items-center gap-3">
      <GoogleIcon v-if="icon" :name="icon" :size="20" :class="danger ? '' : 'text-muted-foreground'" />
      <span class="min-w-0 flex-1">
        <span class="block truncate">{{ label }}</span>
        <span v-if="sublabel" class="ds-micro block truncate">{{ sublabel }}</span>
      </span>
      <GoogleIcon v-if="selected" name="check" :size="20" />
    </component>
  </DropdownMenuItem>
</template>
