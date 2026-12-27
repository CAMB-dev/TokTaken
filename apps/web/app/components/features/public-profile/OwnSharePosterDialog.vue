<script setup lang="ts">
import { computed } from 'vue'
import { useAuthSessionQuery } from '~/composables/queries/useAuthSessionQuery'
import { useOwnSharePreviewQuery } from '~/composables/queries/useOwnSharePreviewQuery'
import { useOwnPosterDialog } from '~/composables/shared/useOwnPosterDialog'

const { isOpen, range } = useOwnPosterDialog()
const { isAuthenticated, user } = useAuthSessionQuery()

const isQueryEnabled = computed(() => Boolean(isOpen.value && isAuthenticated.value))
const isPublic = computed(() => Boolean(user.value?.isPublic))

const { previewData, isFetching, isLoadFailed, errorMessage } = useOwnSharePreviewQuery(
  range,
  isQueryEnabled
)
</script>

<template>
  <PublicProfilePosterDialog
    v-model:open="isOpen"
    v-model:range="range"
    :data="previewData"
    :is-public="isPublic"
    :is-fetching="isFetching"
    :load-error="isLoadFailed ? errorMessage : null"
  />
</template>
