<script setup>
// Retag a saved diff. Tags are plaintext metadata beside the ciphertext, so this
// rewrites them in place — the snapshot is never decrypted or re-encrypted.
import { computed, ref } from 'vue'
import { useVaultStore } from '../../../App/Renderer/useVaultStore'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import { TagChipsField } from '../../../Modules/Snippets/renderer'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'

const vault = useVaultStore()
const pending = computed(() => vault.pendingRetag)
const tagField = ref(null)

function save() {
  const field = tagField.value
  if (!field) return
  vault.setTags(pending.value.id, [...field.tags], field.newColors())
  vault.cancelRetag()
}
const snippetStore = useSnippetStore()
</script>

<template>
  <DialogShell
    v-if="pending"
    width="340px"
    :title="$t('retagDiffDialog.editTags')"
    :should-close-on-escape="false"
    @close="vault.cancelRetag()"
  >
    <form class="dialog-form" @submit.prevent="save">
      <p class="dialog-note">
        {{ $t('retagDiffDialog.tagsFor') }} <strong>“{{ pending.name }}”</strong>.
      </p>
      <TagChipsField ref="tagField" :store="snippetStore" :initial="pending.tags" />
    </form>
    <template #actions>
      <button class="btn btn-primary" @click="save">{{ $t('retagDiffDialog.saveTags') }}</button>
      <button class="btn btn-ghost" @click="vault.cancelRetag()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./styles/RetagDiffDialog.css"></style>
