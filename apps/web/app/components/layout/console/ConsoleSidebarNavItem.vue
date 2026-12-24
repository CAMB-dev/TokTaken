<script setup lang="ts">
import type { ConsoleNavItem, NavBadgeTone } from '~/lib/console-nav'
import { computed } from 'vue'
import { cn } from '~/lib/utils'

const props = withDefaults(
  defineProps<{
    item: ConsoleNavItem
    active?: boolean
  }>(),
  {
    active: false,
  }
)

const emit = defineEmits<{
  navigate: []
}>()

const pastelToneClasses: Record<NavBadgeTone, string> = {
  blue: 'bg-nav-blue text-nav-blue-foreground',
  purple: 'bg-nav-purple text-nav-purple-foreground',
  indigo: 'bg-nav-indigo text-nav-indigo-foreground',
  emerald: 'bg-nav-emerald text-nav-emerald-foreground',
  sky: 'bg-nav-sky text-nav-sky-foreground',
  cyan: 'bg-nav-cyan text-nav-cyan-foreground',
  amber: 'bg-nav-amber text-nav-amber-foreground',
  rose: 'bg-nav-rose text-nav-rose-foreground',
}

const iconCircleClass = computed(() => {
  if (props.active) {
    return 'bg-sidebar-primary text-sidebar-primary-foreground shadow-2xs'
  }
  return pastelToneClasses[props.item.tone]
})
</script>

<template>
  <NuxtLink
    v-if="!item.disabled && item.to"
    :to="item.to"
    :class="
      cn(
        'group flex items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-sm transition-colors',
        active
          ? 'w-fit max-w-full bg-sidebar-accent pr-5 font-medium text-sidebar-accent-foreground'
          : 'w-full text-sidebar-foreground hover:bg-foreground/[0.045]'
      )
    "
    @click="emit('navigate')"
  >
    <span
      :class="cn('flex size-9 shrink-0 items-center justify-center rounded-full transition-colors', iconCircleClass)"
    >
      <component :is="item.icon" class="size-[18px]" />
    </span>
    <span class="truncate">{{ item.label }}</span>
  </NuxtLink>

  <div
    v-else
    aria-disabled="true"
    class="group flex w-full cursor-not-allowed items-center justify-between gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm text-sidebar-foreground/65"
  >
    <span class="flex min-w-0 items-center gap-3">
      <span
        :class="cn('flex size-9 shrink-0 items-center justify-center rounded-full opacity-85', iconCircleClass)"
      >
        <component :is="item.icon" class="size-[18px]" />
      </span>
      <span class="truncate">{{ item.label }}</span>
    </span>
    <span class="shrink-0 text-[10px] text-muted-foreground/70 opacity-0 transition-opacity group-hover:opacity-100">
      即将上线
    </span>
  </div>
</template>
