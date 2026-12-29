<script setup lang="ts">
import type { PublicHeroBackdropVariant } from '~/lib/public-hero-backdrop'
import { computed, useTemplateRef } from 'vue'
import { useBackdropScrollParallax } from '~/composables/shared/useBackdropScrollParallax'
import {
  buildBackdropMotionStyles,
  buildBackdropRotationStyle,
  buildBackdropScrollStyle,
  getPublicHeroBackdropAccents,
} from '~/lib/public-hero-backdrop'

const props = defineProps<{
  variant: PublicHeroBackdropVariant
}>()

const backdropRef = useTemplateRef<HTMLElement>('backdrop')
useBackdropScrollParallax(backdropRef)

const accentViews = computed(() =>
  getPublicHeroBackdropAccents(props.variant).map((item) => ({
    item,
    scrollStyle: buildBackdropScrollStyle(item),
    motionStyles: buildBackdropMotionStyles(item),
    rotationClass: item.rotation.mode === 'spin' ? 'ds-hero-ambient-spin' : 'ds-hero-ambient-rock',
    rotationStyle: buildBackdropRotationStyle(item),
  }))
)
</script>

<template>
  <div
    ref="backdrop"
    class="ds-hero-ambient-backdrop pointer-events-none absolute inset-x-0 top-0 z-0 h-[100svh] overflow-hidden select-none"
    aria-hidden="true"
  >
    <div class="relative mx-auto h-full w-full max-w-[1680px]">
      <span
        v-for="{ item, scrollStyle, motionStyles, rotationClass, rotationStyle } in accentViews"
        :key="item.id"
        class="ds-hero-ambient-scroll absolute"
        :class="[item.positionClass, item.visibilityClass]"
        :style="scrollStyle"
      >
        <span class="block scale-75 sm:scale-100">
          <!-- Circular ring orbit -->
          <span
            v-if="item.motion.kind === 'orbit'"
            class="ds-hero-ambient-orbit-arm block"
            :style="motionStyles.outer"
          >
            <span class="ds-hero-ambient-orbit-body block" :style="motionStyles.inner">
              <span class="block" :class="rotationClass" :style="rotationStyle">
                <PublicHeroBackdropShape
                  :shape="item.shape"
                  :tone="item.tone"
                  :width="item.width"
                  :height="item.height"
                />
              </span>
            </span>
          </span>

          <!-- Nearly-straight shallow arc -->
          <span
            v-else-if="item.motion.kind === 'arc'"
            class="ds-hero-ambient-arc-axis block"
            :style="motionStyles.axis"
          >
            <span class="ds-hero-ambient-arc-u block" :style="motionStyles.outer">
              <span class="ds-hero-ambient-arc-v block" :style="motionStyles.inner">
                <span class="block" :class="rotationClass" :style="rotationStyle">
                  <PublicHeroBackdropShape
                    :shape="item.shape"
                    :tone="item.tone"
                    :width="item.width"
                    :height="item.height"
                  />
                </span>
              </span>
            </span>
          </span>

          <!-- Organic Lissajous curve -->
          <span v-else class="ds-hero-ambient-x block" :style="motionStyles.outer">
            <span class="ds-hero-ambient-y block" :style="motionStyles.inner">
              <span class="block" :class="rotationClass" :style="rotationStyle">
                <PublicHeroBackdropShape
                  :shape="item.shape"
                  :tone="item.tone"
                  :width="item.width"
                  :height="item.height"
                />
              </span>
            </span>
          </span>
        </span>
      </span>
    </div>
  </div>
</template>
