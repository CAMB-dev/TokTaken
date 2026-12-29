<script setup lang="ts">
import type { PublicHeroBackdropAccent, PublicHeroBackdropVariant } from '~/lib/public-hero-backdrop'
import { computed } from 'vue'
import { getPublicHeroBackdropAccents } from '~/lib/public-hero-backdrop'

const props = defineProps<{
  variant: PublicHeroBackdropVariant
}>()

const accents = computed(() => getPublicHeroBackdropAccents(props.variant))

function outerStyle(item: PublicHeroBackdropAccent) {
  return {
    opacity: item.opacity,
    '--ambient-dx': `${item.driftX}px`,
    '--ambient-tx': `${item.periodXSec}s`,
    '--ambient-delay-x': `${item.delayXSec}s`,
  }
}

function innerStyle(item: PublicHeroBackdropAccent) {
  return {
    '--ambient-dy': `${item.driftY}px`,
    '--ambient-ty': `${item.periodYSec}s`,
    '--ambient-delay-y': `${item.delayYSec}s`,
    '--ambient-rot-a': `${item.baseRotateDeg - item.rockDeg}deg`,
    '--ambient-rot-b': `${item.baseRotateDeg + item.rockDeg}deg`,
  }
}
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 overflow-hidden select-none"
    aria-hidden="true"
  >
    <span
      v-for="item in accents"
      :key="item.id"
      class="ds-hero-ambient-x absolute"
      :class="[item.positionClass, item.showOnMobile ? 'block' : 'hidden sm:block']"
      :style="outerStyle(item)"
    >
      <span class="ds-hero-ambient-y block" :style="innerStyle(item)">
        <PublicHeroBackdropShape
          :shape="item.shape"
          :tone="item.tone"
          :width="item.width"
          :height="item.height"
        />
      </span>
    </span>
  </div>
</template>
