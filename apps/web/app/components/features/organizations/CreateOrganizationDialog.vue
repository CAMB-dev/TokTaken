<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useCreateOrganizationMutation } from '~/composables/mutations/useCreateOrganizationMutation'
import { formatOrganizationError } from '~/lib/organization-utils'

const open = defineModel<boolean>('open', { required: true })

const name = ref('')
const slug = ref('')
const nameError = ref<string | null>(null)
const slugError = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

const { mutateAsync: createOrganization, isPending } = useCreateOrganizationMutation()

watch(open, (isOpen) => {
  if (isOpen) {
    name.value = ''
    slug.value = ''
    clearErrors()
  }
})

const slugHint = computed(() => {
  const value = slug.value.trim().toLowerCase()
  return value ? `组织标识：${value}` : '留空时根据名称自动生成'
})

function clearErrors() {
  nameError.value = null
  slugError.value = null
  errorMessage.value = null
}

async function handleSubmit() {
  clearErrors()
  const trimmedName = name.value.trim()
  const trimmedSlug = slug.value.trim().toLowerCase()

  if (trimmedName.length < 2) {
    nameError.value = '至少输入 2 个字符'
    document.getElementById('org-name')?.focus()
    return
  }

  if (trimmedName.length > 64) {
    nameError.value = '组织名称不能超过 64 个字符'
    document.getElementById('org-name')?.focus()
    return
  }

  if (trimmedSlug && !/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(trimmedSlug)) {
    slugError.value = '只能用小写字母、数字和连字符，且不能以连字符开头或结尾'
    document.getElementById('org-slug')?.focus()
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
  <AppDialog v-model:open="open" title="创建组织">
    <template #description>你会成为组织的创建人，可以通过邀请链接加入成员，并在组织视图查看全员的聚合用量。</template>

    <form class="mt-6 space-y-5" novalidate @submit.prevent="handleSubmit">
      <InlineAlert v-if="errorMessage">{{ errorMessage }}</InlineAlert>

      <FormField id="org-name" v-slot="{ invalid, describedBy }" label="组织名称" required :error="nameError">
        <input
          id="org-name"
          v-model="name"
          class="ds-input"
          placeholder="Acme AI Lab"
          maxlength="64"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          :disabled="isPending"
        >
      </FormField>

      <FormField id="org-slug" v-slot="{ invalid, describedBy }" label="组织标识" :hint="slugHint" :error="slugError">
        <input
          id="org-slug"
          v-model="slug"
          class="ds-input"
          placeholder="acme-ai"
          maxlength="48"
          :aria-invalid="invalid"
          :aria-describedby="describedBy"
          :disabled="isPending"
        >
      </FormField>

      <div class="ds-modal__foot">
        <button type="button" class="ds-btn ds-btn--text" :disabled="isPending" @click="open = false">
          取消
        </button>
        <button type="submit" class="ds-btn ds-btn--filled" :disabled="isPending">
          <SpinnerIcon v-if="isPending" />
          {{ isPending ? '创建中…' : '创建' }}
        </button>
      </div>
    </form>
  </AppDialog>
</template>
