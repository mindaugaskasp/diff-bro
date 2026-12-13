<script setup lang="ts">
// Retag a saved diff. Tags are plaintext metadata beside the ciphertext, so this
// rewrites them in place — the snapshot is never decrypted or re-encrypted.
import { useTemplateRef } from 'vue'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import type { SnippetStore } from './SnippetStore'
import TagChipsField from './TagChipsField.vue'

defineProps<{
  store: SnippetStore
  pending: { readonly name: string; readonly tags: readonly string[] } | null
}>()
const emit = defineEmits<{ save: [tags: string[], colors: Record<string, string>]; cancel: [] }>()

// What the chips field exposes, read on a save.
interface TagChips {
  readonly tags: readonly string[]
  readonly newColors: () => Record<string, string>
}
const tagField = useTemplateRef<TagChips>('tagField')

function submit(): void {
  const field = tagField.value
  if (!field) return
  emit('save', [...field.tags], field.newColors())
}
</script>

<template>
  <DialogShell
    v-if="pending"
    width="340px"
    :title="$t('retagDiffDialog.editTags')"
    :should-close-on-escape="false"
    @close="emit('cancel')"
  >
    <form class="dialog-form" @submit.prevent="submit">
      <p class="dialog-note">
        {{ $t('retagDiffDialog.tagsFor') }} <strong>“{{ pending.name }}”</strong>.
      </p>
      <TagChipsField ref="tagField" :store="store" :initial="pending.tags" />
    </form>
    <template #actions>
      <button class="btn btn-primary" @click="submit">{{ $t('retagDiffDialog.saveTags') }}</button>
      <button class="btn btn-ghost" @click="emit('cancel')">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/RetagDiffDialog.css"></style>
