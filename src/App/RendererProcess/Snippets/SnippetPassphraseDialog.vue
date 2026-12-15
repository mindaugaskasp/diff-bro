<script setup lang="ts">
import { computed, ref } from 'vue'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { MIN_PASSPHRASE_LENGTH } from '../../../Shared/Kernel/minPassphraseLength'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useSnippetStore } from './useSnippetStore'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'

const store = useSnippetStore()
const diff = useDiffStore()
const passphrase = ref('')
const isBusy = ref(false)

const mode = computed(() => (store.isImportPending ? 'import' : 'export'))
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
  passphrase.value = ''
}

async function submit(): Promise<void> {
  if (!passphrase.value || isBusy.value) return
  // A minimum only when creating a file: an import takes whatever the file was made with.
  if (mode.value === 'export' && isPassphraseTooShort(passphrase.value)) {
    diff.showNotice(t('passphrase.tooShort', { count: MIN_PASSPHRASE_LENGTH }))
    return
  }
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
  <DialogShell width="360px" :title="title" :should-close-on-escape="false" @close="close">
    <form class="dialog-form" @submit.prevent="submit">
      <p class="dialog-note">
        {{
          mode === 'import'
            ? $t('snippetPassphraseDialog.enterExisting')
            : $t('snippetPassphraseDialog.chooseNew')
        }}
      </p>
      <label>
        {{ $t('snippetPassphraseDialog.passphrase') }}
        <input v-model="passphrase" v-focus type="password" autocomplete="off" spellcheck="false" />
      </label>
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="close">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="!passphrase || isBusy">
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
