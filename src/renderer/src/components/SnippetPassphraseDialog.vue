<script setup>
import { computed, ref } from 'vue'
import { useSnippetStore } from '../../../App/Renderer/useSnippetStore'
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import { isPassphraseTooShort } from '../../../Shared/Kernel/isPassphraseTooShort'
import { MIN_PASSPHRASE_LENGTH } from '../../../Shared/Kernel/minPassphraseLength'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'
import { t } from '../../../Shared/Ui/t'

const store = useSnippetStore()
const diff = useDiffStore()
const passphrase = ref('')
const busy = ref(false)

const mode = computed(() => (store.isImportPending ? 'import' : 'export'))
const exportAll = computed(() => store.pendingExport?.all === true)
const exportTagName = computed(() => store.pendingExport?.tag || 'Default')
const title = computed(() => {
  if (mode.value === 'import') return t('snippetPassphraseDialog.importTitle')
  return exportAll.value
    ? t('snippetPassphraseDialog.exportAllTitle')
    : t('snippetPassphraseDialog.exportTagTitle', { tag: exportTagName.value })
})

async function runImport() {
  const res = await store.importSnippets(passphrase.value)
  if (!res.ok && res.error.code === 'cancelled') return
  diff.showNotice(
    res.ok
      ? t('snippetPassphraseDialog.imported', { note: res.value.signerNote }).trim()
      : res.error.message
  )
}

async function runExport() {
  const res = exportAll.value
    ? await store.exportAll(passphrase.value)
    : await store.exportTag(store.pendingExport.tag, passphrase.value)
  if (!res.ok && res.error === 'cancelled') return
  diff.showNotice(
    res.ok
      ? t('snippetPassphraseDialog.exportedTo', { path: res.value.path })
      : t('snippetPassphraseDialog.exportFailed')
  )
}

async function submit() {
  if (!passphrase.value || busy.value) return
  // Enforce a minimum only when creating a file; import must accept whatever
  // the file was made with.
  if (mode.value === 'export' && isPassphraseTooShort(passphrase.value)) {
    diff.showNotice(t('passphrase.tooShort', { count: MIN_PASSPHRASE_LENGTH }))
    return
  }
  busy.value = true
  try {
    await (mode.value === 'import' ? runImport() : runExport())
    close()
  } finally {
    busy.value = false
  }
}

function close() {
  store.pendingExport = null
  store.isImportPending = false
  passphrase.value = ''
}
</script>

<template>
  <DialogShell width="360px" :title="title" @close="close">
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
        <input
          v-model="passphrase"
          type="password"
          autocomplete="off"
          spellcheck="false"
          autofocus
        />
      </label>
      <div class="dialog-actions">
        <button type="submit" class="btn btn-primary" :disabled="!passphrase || busy">
          {{
            mode === 'import'
              ? $t('snippetPassphraseDialog.import')
              : $t('snippetPassphraseDialog.export')
          }}
        </button>
        <button type="button" class="btn btn-ghost" @click="close">
          {{ $t('common.cancel') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>
<style scoped src="./styles/SnippetPassphraseDialog.css"></style>
