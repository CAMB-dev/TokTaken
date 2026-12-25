<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DropdownMenuContent } from '~/components/ui/dropdown-menu'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{ align?: 'start' | 'end'; class?: HTMLAttributes['class'] }>(),
  { align: 'start', class: undefined }
)
</script>

<template>
  <DropdownMenuContent
    :align="align"
    :class="
      cn(
        'w-auto min-w-[200px] rounded-(--md-sys-shape-corner-extra-small) p-0 py-2 shadow-(--md-sys-elevation-level2) ring-0',
        props.class
      )
    "
  >
    <slot />
  </DropdownMenuContent>
</template>
