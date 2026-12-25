<script setup lang="ts">
withDefaults(
  defineProps<{
    steps: ReadonlyArray<{ title: string; detail: string }>
    /** 始终纵向排列，用于窄侧栏 */
    vertical?: boolean
  }>(),
  { vertical: false }
)
</script>

<template>
  <ol :class="['flex flex-col gap-5', !vertical && 'md:flex-row md:gap-0']">
    <li
      v-for="(item, index) in steps"
      :key="item.title"
      :class="['flex gap-3', !vertical && 'min-w-0 md:block md:flex-1 md:pr-4']"
    >
      <div :class="['shrink-0', !vertical && 'md:mb-2 md:flex md:items-center md:gap-2']">
        <span class="ds-step__node">{{ index + 1 }}</span>
        <span
          v-if="!vertical"
          :class="['ds-step__bar max-md:hidden', index === steps.length - 1 && 'invisible']"
        />
      </div>
      <div>
        <p class="ds-step__name">{{ item.title }}</p>
        <p class="ds-caption mt-0.5 max-w-[48ch]">{{ item.detail }}</p>
      </div>
    </li>
  </ol>
</template>
