<script setup lang="ts">
import type { ConsoleNavItem } from '~/lib/console-nav'

defineProps<{
  item: ConsoleNavItem
  active: boolean
  collapsed: boolean
}>()
</script>

<template>
  <NuxtLink
    v-if="item.to"
    :to="item.to"
    :class="['ds-nav__item ds-state', active && 'is-active']"
    :aria-current="active ? 'page' : undefined"
    :aria-label="item.label"
    :title="collapsed ? item.label : undefined"
  >
    <span :class="['ds-nav__icon', `ds-tone-${item.tone}`]">
      <GoogleIcon :name="item.icon" filled :size="20" />
    </span>
    <span class="ds-nav__label">{{ item.label }}</span>
  </NuxtLink>

  <span
    v-else
    class="ds-nav__item cursor-not-allowed text-muted-foreground max-[839px]:hidden"
    aria-disabled="true"
    :title="`${item.label}即将上线`"
  >
    <span class="ds-nav__icon"><GoogleIcon :name="item.icon" filled :size="20" /></span>
    <span class="ds-nav__label">{{ item.label }}</span>
    <span class="ds-nav__label ds-tag -ml-1">即将上线</span>
  </span>
</template>
