<script setup lang="ts">
import type { PublicProfileRange, PublicProfileResponse } from '@toktaken/shared'
import { useClipboard } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { buildSharePosterTargetUrl, renderPublicProfilePosterBlob } from '~/lib/share-poster'

const open = defineModel<boolean>('open', { required: true })
const range = defineModel<PublicProfileRange>('range', { required: true })

const props = withDefaults(
  defineProps<{
    data: PublicProfileResponse | null
    isPublic?: boolean
    isFetching?: boolean
    loadError?: string | null
  }>(),
  {
    isPublic: true,
    isFetching: false,
    loadError: null,
  }
)

const RANGE_OPTIONS: ReadonlyArray<{ value: PublicProfileRange; label: string }> = [
  { value: 'last_7d', label: '近 7 天' },
  { value: 'last_30d', label: '近 30 天' },
  { value: 'this_year', label: '今年' },
]

const posterUrl = ref<string | null>(null)
const posterBlob = ref<Blob | null>(null)
const isRendering = ref(false)
const renderError = ref<string | null>(null)
const imageCopied = ref(false)
const imageCopyUnsupported = ref(false)

const { copy: copyLink, copied: linkCopied } = useClipboard({ copiedDuring: 2000 })

const shareUrl = computed(() =>
  props.data ? buildSharePosterTargetUrl(props.data.profile.personalSlug, props.isPublic) : ''
)
const displayError = computed(() => props.loadError || renderError.value)

let renderToken = 0

async function regeneratePoster() {
  if (!open.value || !props.data || !import.meta.client) return
  const currentToken = ++renderToken
  isRendering.value = true
  renderError.value = null
  imageCopied.value = false

  try {
    const result = await renderPublicProfilePosterBlob(props.data, { isPublic: props.isPublic })
    if (currentToken !== renderToken) return
    posterUrl.value = result.dataUrl
    posterBlob.value = result.blob
  } catch {
    if (currentToken !== renderToken) return
    renderError.value = '生成分享图失败，请稍后重试。'
  } finally {
    if (currentToken === renderToken) {
      isRendering.value = false
    }
  }
}

watch(
  [open, () => props.data, () => props.isPublic],
  () => {
    if (open.value && props.data) {
      regeneratePoster()
    }
  },
  { immediate: true }
)

function handleDownload() {
  if (!posterUrl.value || !props.data) return
  const link = document.createElement('a')
  link.href = posterUrl.value
  link.download = props.isPublic
    ? `toktaken-${props.data.profile.personalSlug}-${props.data.range}.png`
    : `toktaken-share-${props.data.range}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function handleCopyImage() {
  if (!posterBlob.value || !import.meta.client) return
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    imageCopyUnsupported.value = true
    return
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': posterBlob.value })])
    imageCopied.value = true
    window.setTimeout(() => {
      imageCopied.value = false
    }, 2000)
  } catch {
    imageCopyUnsupported.value = true
  }
}
</script>

<template>
  <AppDialog v-model:open="open" title="生成分享图">
    <template #description>
      {{
        props.isPublic
          ? '扫描卡片底部二维码可直接进入公开主页，支持保存高清 PNG 分享到社交平台。'
          : '扫描卡片底部二维码可直接访问 TokTaken 官网，支持保存高清 PNG 分享到社交平台。'
      }}
    </template>

    <div class="mt-4 space-y-4">
      <div class="flex items-center justify-center gap-1.5" role="group" aria-label="分享图统计周期">
        <button
          v-for="opt in RANGE_OPTIONS"
          :key="opt.value"
          type="button"
          :aria-pressed="range === opt.value"
          :class="[
            'inline-flex h-8 items-center rounded-full px-3.5 text-[12px] transition-colors',
            range === opt.value
              ? 'bg-(--md-sys-color-secondary-container) font-medium text-(--md-sys-color-on-secondary-container)'
              : 'bg-(--md-sys-color-surface-container-low) text-muted-foreground hover:text-foreground',
          ]"
          @click="range = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>

      <div class="flex justify-center">
        <div
          class="relative aspect-[2/3] w-full max-w-[300px] overflow-hidden rounded-[20px] bg-(--md-sys-color-surface-container) shadow-(--ds-elevation-popover)"
        >
          <img
            v-if="posterUrl"
            :src="posterUrl"
            :alt="props.isPublic ? '公开个人数据分享图预览' : '个人数据分享图预览'"
            class="size-full object-cover"
            :class="isRendering || isFetching ? 'opacity-65 transition-opacity' : 'transition-opacity'"
          >
          <div v-else class="ds-skeleton size-full" aria-busy="true" />
        </div>
      </div>

      <p v-if="displayError" class="ds-micro text-center text-destructive" role="alert">
        {{ displayError }}
      </p>
      <p v-else-if="imageCopyUnsupported" class="ds-micro text-center text-muted-foreground">
        当前浏览器不支持直接复制图片，请点击「保存图片」下载。
      </p>

      <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
        <button
          type="button"
          class="ds-btn ds-btn--filled"
          :disabled="!posterUrl || isRendering"
          @click="handleDownload"
        >
          <GoogleIcon name="download" :size="18" />
          <span>保存图片</span>
        </button>

        <button
          type="button"
          class="ds-btn ds-btn--tonal"
          :disabled="!posterBlob || isRendering"
          @click="handleCopyImage"
        >
          <GoogleIcon :name="imageCopied ? 'check' : 'content_copy'" :size="18" />
          <span>{{ imageCopied ? '已复制图片' : '复制图片' }}</span>
        </button>

        <button
          v-if="props.isPublic"
          type="button"
          class="ds-btn ds-btn--text"
          :disabled="!shareUrl"
          @click="shareUrl && copyLink(shareUrl)"
        >
          <GoogleIcon :name="linkCopied ? 'check' : 'link'" :size="18" />
          <span>{{ linkCopied ? '已复制链接' : '复制链接' }}</span>
        </button>
      </div>
    </div>
  </AppDialog>
</template>
