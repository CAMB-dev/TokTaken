<script setup lang="ts">
defineProps<{
  id: string
  label: string
  required?: boolean
  hint?: string
  error?: string | null
}>()
</script>

<template>
  <div class="ds-field">
    <label :for="id" class="ds-field__label">{{ label }}<i v-if="required">*</i></label>
    <slot :invalid="error ? 'true' as const : undefined" :described-by="error || hint ? `${id}-help` : undefined" />
    <p v-if="error" :id="`${id}-help`" class="ds-field__error">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-help`" class="ds-field__hint">{{ hint }}</p>
  </div>
</template>
