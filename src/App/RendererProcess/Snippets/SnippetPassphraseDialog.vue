<script setup lang="ts">
import { computed, ref } from 'vue'
import PassphraseField from '../../../Shared/Ui/Control/PassphraseField.vue'
import { usePassphraseChoice } from '../../../Shared/Ui/Control/usePassphraseChoice'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSnippetStore } from './useSnippetStore'

const store = useSnippetStore()
const diff = useDiffStore()
const isBusy = ref(false)

const mode = computed(() => (store.isImportPending ? 'import' : 'export'))
const choice = usePassphraseChoice(() => mode.value === 'export')
const { passphrase, repeated, isRevealed, canSubmit, issueText } = choice
const isExportAll = computed(() => store.pendingExport?.all === true)
const exportTagName = computed(() => (store.pendingExport?.tag ?? '') || 'Default')
const title = computed(() => {
  if (mode.value === 'import') return t('snippetPassphraseDialog.importTitle')
  return isExportAll.value
    ? t('snippetPassphraseDialog.exportAllTitle')
    : t('snippetPassphraseDialog.exportTagTitle', { tag: exportTagName.value })
})

async function runImport(): Promise<void> {
  const imported = await store.importSnippets(passphrase.value)
  if (!imported.ok && imported.error.code === 'cancelled') return
  diff.showNotice(
    imported.ok
      ? t('snippetPassphraseDialog.imported', { note: imported.value.signerNote }).trim()
      : imported.error.message
  )
}

const exportPending = async (): ReturnType<typeof store.exportAll> =>
  isExportAll.value
    ? store.exportAll(passphrase.value)
    : store.exportTag(store.pendingExport?.tag ?? null, passphrase.value)

async function runExport(): Promise<void> {
  const exported = await exportPending()
  if (!exported.ok && exported.error === 'cancelled') return
  diff.showNotice(
    exported.ok
      ? t('snippetPassphraseDialog.exportedTo', { path: exported.value.path })
      : t('snippetPassphraseDialog.exportFailed')
  )
}

function close(): void {
  store.pendingExport = null
  store.isImportPending = false
  choice.clear()
}

async function submit(): Promise<void> {
  if (!canSubmit.value || isBusy.value) return
  isBusy.value = true
  try {
    await (mode.value === 'import' ? runImport() : runExport())
    close()
  } finally {
    isBusy.value = false
  }
}
</script>

<template>
  <DialogShell size="small" :title="title" :should-close-on-escape="false" @close="close">
    <form class="dialog-form" @submit.prevent="submit">
      <p class="dialog-note">
        {{
          mode === 'import'
            ? $t('snippetPassphraseDialog.enterExisting')
            : $t('snippetPassphraseDialog.chooseNew')
        }}
      </p>
      <PassphraseField
        v-model="passphrase"
        v-model:is-revealed="isRevealed"
        :label="$t('snippetPassphraseDialog.passphrase')"
        should-focus
      />
      <PassphraseField
        v-if="mode === 'export'"
        v-model="repeated"
        :is-revealed="isRevealed"
        :label="$t('passphrase.repeat')"
        :issue="issueText"
        has-issue-line
        is-eyeless
      />
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="close">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="!canSubmit || isBusy">
          {{
            mode === 'import'
              ? $t('snippetPassphraseDialog.import')
              : $t('snippetPassphraseDialog.export')
          }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>
<style scoped src="./Styles/SnippetPassphraseDialog.css"></style>
