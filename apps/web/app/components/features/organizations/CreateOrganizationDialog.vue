<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Alert, AlertDescription } from '~/components/ui/alert'
import { Button } from '~/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useCreateOrganizationMutation } from '~/composables/mutations/useCreateOrganizationMutation'
import { formatOrganizationError } from '~/lib/organization-utils'

const open = defineModel<boolean>('open', { required: true })

const name = ref('')
const slug = ref('')
const errorMessage = ref<string | null>(null)

const { mutateAsync: createOrganization, isPending } = useCreateOrganizationMutation()

watch(open, (isOpen) => {
  if (isOpen) {
    name.value = ''
    slug.value = ''
    errorMessage.value = null
  }
})

const normalizedSlugPreview = computed(() => {
  const value = slug.value.trim().toLowerCase()
  return value || '自动根据组织名称生成'
})

async function handleSubmit() {
  errorMessage.value = null
  const trimmedName = name.value.trim()
  const trimmedSlug = slug.value.trim().toLowerCase()

  if (trimmedName.length < 2) {
    errorMessage.value = '组织名称至少需要 2 个字符'
    return
  }

  if (trimmedSlug && !/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(trimmedSlug)) {
    errorMessage.value = '组织标识仅支持小写字母、数字和连字符（-），且不能以连字符开头或结尾'
    return
  }

  try {
    const result = await createOrganization({
      name: trimmedName,
      ...(trimmedSlug ? { slug: trimmedSlug } : {}),
    })
    open.value = false
    await navigateTo(`/organizations/${result.organization.id}`)
  } catch (err) {
    errorMessage.value = formatOrganizationError(err, '创建组织失败，请稍后重试')
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="rounded-3xl sm:max-w-[460px]">
      <DialogHeader>
        <DialogTitle>创建组织</DialogTitle>
        <DialogDescription>
          创建后您将成为组织创建人，可通过邀请链接邀请成员协作并按组织聚合 Token 统计。
        </DialogDescription>
      </DialogHeader>

      <form class="space-y-4 pt-1" @submit.prevent="handleSubmit">
        <Alert v-if="errorMessage" variant="destructive" class="rounded-2xl">
          <GoogleIcon name="error" :size="18" />
          <AlertDescription>{{ errorMessage }}</AlertDescription>
        </Alert>

        <div class="space-y-1.5">
          <label for="org-name" class="text-sm font-medium text-foreground">
            组织名称 <span class="text-destructive">*</span>
          </label>
          <Input
            id="org-name"
            v-model="name"
            placeholder="例如：Acme AI Lab"
            maxlength="80"
            class="h-10 rounded-xl"
            :disabled="isPending"
            required
          />
        </div>

        <div class="space-y-1.5">
          <label for="org-slug" class="text-sm font-medium text-foreground">
            组织标识 Slug <span class="text-xs font-normal text-muted-foreground">（可选）</span>
          </label>
          <Input
            id="org-slug"
            v-model="slug"
            placeholder="例如：acme-ai"
            maxlength="48"
            class="h-10 rounded-xl font-mono text-sm"
            :disabled="isPending"
          />
          <p class="text-xs text-muted-foreground">
            视角标识预览：<span class="font-mono text-foreground">org:{{ normalizedSlugPreview }}</span>
          </p>
        </div>

        <DialogFooter class="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            class="rounded-full"
            :disabled="isPending"
            @click="open = false"
          >
            取消
          </Button>
          <Button type="submit" class="rounded-full" :disabled="isPending">
            <GoogleIcon
              v-if="isPending"
              name="progress_activity"
              :size="18"
              class="animate-spin"
            />
            <span>{{ isPending ? '创建中…' : '创建组织' }}</span>
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
