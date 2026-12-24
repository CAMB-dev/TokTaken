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
    return 'bg-sidebar-primary text-sidebar-primary-foreground'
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
        'group flex h-14 w-fit max-w-full items-center gap-2.5 rounded-full p-2 text-[14px] leading-5 font-medium transition-colors',
        active
          ? 'bg-sidebar-accent pr-[18px] text-sidebar-accent-foreground'
          : 'pr-4 text-sidebar-foreground hover:bg-foreground/[0.06]'
      )
    "
    @click="emit('navigate')"
  >
    <span
      :class="cn('flex size-10 shrink-0 items-center justify-center rounded-full transition-colors', iconCircleClass)"
    >
      <GoogleIcon
        :name="item.icon"
        :size="24"
        :filled="active || Boolean(item.filled)"
      />
    </span>
    <span class="truncate">{{ item.label }}</span>
  </NuxtLink>

  <div
    v-else
    aria-disabled="true"
    class="group flex h-14 w-full cursor-not-allowed items-center justify-between gap-2 rounded-full p-2 pr-3 text-[14px] leading-5 font-medium text-sidebar-foreground"
  >
    <span class="flex min-w-0 items-center gap-2.5">
      <span
        :class="cn('flex size-10 shrink-0 items-center justify-center rounded-full', iconCircleClass)"
      >
        <GoogleIcon :name="item.icon" :size="24" :filled="Boolean(item.filled)" />
      </span>
      <span class="truncate">{{ item.label }}</span>
    </span>
    <span
      class="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-normal text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
    >
      即将上线
    </span>
  </div>
</template>
