<script setup lang="ts">
import { useOwnPosterDialog } from '~/composables/shared/useOwnPosterDialog'

const { openOwnPosterDialog } = useOwnPosterDialog()
</script>

<template>
  <header class="ds-topbar">
    <div class="ds-topbar__brand">
      <ConsoleBrand />
    </div>

    <ConsoleSearch class="max-[839px]:hidden" />

    <div class="ds-topbar__actions">
      <button
        type="button"
        class="ds-btn ds-btn--icon"
        aria-label="生成分享图"
        title="生成分享图"
        @click="openOwnPosterDialog()"
      >
        <GoogleIcon name="share" :size="22" />
      </button>
      <ConsoleAccountMenu />
    </div>
  </header>
</template>
