<script setup lang="ts">
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { usePublicProfileDialog } from '~/composables/shared/usePublicProfileDialog'

const { user } = useAuthSessionQuery()
const { openPublicProfileDialog } = usePublicProfileDialog()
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
        class="ds-btn ds-btn--icon relative"
        :aria-label="user?.isPublic ? '公开个人主页（已公开）' : '公开个人主页设置'"
        :title="user?.isPublic ? '公开个人主页（已公开）' : '公开个人主页设置'"
        @click="openPublicProfileDialog()"
      >
        <GoogleIcon
          name="public"
          :size="20"
          :filled="Boolean(user?.isPublic)"
          :class="user?.isPublic ? 'text-primary' : 'text-muted-foreground'"
        />
        <span
          v-if="user?.isPublic"
          class="absolute top-2 right-2 size-2 rounded-full bg-(--ds-success) ring-2 ring-background"
          aria-hidden="true"
        />
      </button>
      <ConsoleAccountMenu />
    </div>
  </header>
</template>
