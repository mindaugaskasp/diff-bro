<script setup lang="ts">
import { computed, ref } from 'vue'
import PassphraseField from '../../../Shared/Ui/Control/PassphraseField.vue'
import { usePassphraseChoice } from '../../../Shared/Ui/Control/usePassphraseChoice'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { ConfigBackupStore } from './ConfigBackupStore'

const props = defineProps<{ store: ConfigBackupStore }>()

const isBusy = ref(false)
const isBackup = computed(() => props.store.mode === 'backup')
const choice = usePassphraseChoice(() => isBackup.value)
const { passphrase, repeated, isRevealed, canSubmit, issueText } = choice
const destination = computed(() => props.store.pendingPath)

function close(): void {
  props.store.close()
  choice.clear()
}

async function submit(): Promise<void> {
  if (!canSubmit.value || isBusy.value) return
  isBusy.value = true
  try {
    if ((await props.store.submit(passphrase.value)) === 'done') close()
  } finally {
    isBusy.value = false
  }
}
</script>

<template>
  <DialogShell
    size="small"
    :title="
      isBackup
        ? $t('configBackupDialog.backUpConfiguration')
        : $t('configBackupDialog.restoreConfiguration')
    "
    :should-close-on-escape="false"
    @close="close"
  >
    <form class="dialog-form" @submit.prevent="submit">
      <p class="dialog-note">
        <template v-if="isBackup">
          {{ $t('configBackup.dialog.encryptsYourIdentityKeysTrusted') }}
        </template>
        <template v-else>
          {{ $t('configBackup.dialog.restoresIdentityKeysTrustedHosts') }}
        </template>
      </p>
      <p v-if="destination" class="dialog-note dest">
        {{ $t('configBackup.dialog.writingTo') }} {{ destination }}
      </p>
      <PassphraseField
        v-model="passphrase"
        v-model:is-revealed="isRevealed"
        :label="$t('configBackup.dialog.passphrase')"
        should-focus
      />
      <PassphraseField
        v-if="isBackup"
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
          {{ isBackup ? $t('configBackupDialog.backUp') : $t('configBackupDialog.restore') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/ConfigBackupDialog.css"></style>
