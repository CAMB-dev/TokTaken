<script setup lang="ts">
import type { PublicHeroBackdropAccent, PublicHeroBackdropVariant } from '~/lib/public-hero-backdrop'
import { computed, useTemplateRef } from 'vue'
import { useBackdropScrollParallax } from '~/composables/shared/useBackdropScrollParallax'
import { getPublicHeroBackdropAccents } from '~/lib/public-hero-backdrop'

const props = defineProps<{
  variant: PublicHeroBackdropVariant
}>()

const backdropRef = useTemplateRef<HTMLElement>('backdrop')
useBackdropScrollParallax(backdropRef)

const accents = computed(() => getPublicHeroBackdropAccents(props.variant))

function scrollLayerStyle(item: PublicHeroBackdropAccent) {
  return {
    opacity: item.opacity,
    '--ambient-scroll-x': `${item.scrollFactorX}px`,
    '--ambient-scroll-y': `${item.scrollFactorY}px`,
    '--ambient-scroll-rot': `${item.scrollRotateDeg}deg`,
  }
}

function driftXStyle(item: PublicHeroBackdropAccent) {
  return {
    '--ambient-dx': `${item.driftX}px`,
    '--ambient-tx': `${item.periodXSec}s`,
    '--ambient-delay-x': `${item.delayXSec}s`,
  }
}

function driftYStyle(item: PublicHeroBackdropAccent) {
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
    ref="backdrop"
    class="ds-hero-ambient-backdrop pointer-events-none absolute inset-x-0 top-0 z-0 h-[100svh] overflow-hidden select-none"
    aria-hidden="true"
  >
    <div class="relative mx-auto h-full w-full max-w-[1680px]">
      <span
        v-for="item in accents"
        :key="item.id"
        class="ds-hero-ambient-scroll absolute"
        :class="[item.positionClass, item.visibilityClass]"
        :style="scrollLayerStyle(item)"
      >
        <span class="ds-hero-ambient-x block" :style="driftXStyle(item)">
          <span class="ds-hero-ambient-y block" :style="driftYStyle(item)">
            <PublicHeroBackdropShape
              :shape="item.shape"
              :tone="item.tone"
              :width="item.width"
              :height="item.height"
            />
          </span>
        </span>
      </span>
    </div>
  </div>
</template>
