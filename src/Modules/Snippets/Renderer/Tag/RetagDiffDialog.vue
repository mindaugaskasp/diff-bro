<script setup lang="ts">
// Retag a saved diff. Tags are plaintext metadata beside the ciphertext, so this
// rewrites them in place — the snapshot is never decrypted or re-encrypted.
import { useTemplateRef } from 'vue'
import { presentOf } from '../../../../Shared/Kernel/presentOf'
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import type { SnippetStore } from '../Library/SnippetStore'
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
  const field = presentOf(tagField.value, 'the tag field')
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
      <button class="btn btn-ghost" @click="emit('cancel')">
        {{ $t('common.cancel') }}
      </button>
      <button class="btn btn-primary" @click="submit">{{ $t('retagDiffDialog.saveTags') }}</button>
    </template>
  </DialogShell>
</template>
