<script setup lang="ts">
import { computed, ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { ConfigBackupStore } from './ConfigBackupStore'
import { vFocus } from '../../../Shared/Ui/Focus/vFocus'

const props = defineProps<{ store: ConfigBackupStore }>()

const passphrase = ref('')
const isBusy = ref(false)
const isBackup = computed(() => props.store.mode === 'backup')
const destination = computed(() => props.store.pendingPath)

function close(): void {
  props.store.close()
  passphrase.value = ''
}

async function submit(): Promise<void> {
  if (passphrase.value === '' || isBusy.value) return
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
    width="380px"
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
      <label>
        {{ $t('configBackup.dialog.passphrase') }}
        <input v-model="passphrase" v-focus type="password" autocomplete="off" spellcheck="false" />
      </label>
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" @click="close">
          {{ $t('common.cancel') }}
        </button>
        <button type="submit" class="btn btn-primary" :disabled="!passphrase || isBusy">
          {{ isBackup ? $t('configBackupDialog.backUp') : $t('configBackupDialog.restore') }}
        </button>
      </div>
    </form>
  </DialogShell>
</template>

<style scoped src="./Styles/ConfigBackupDialog.css"></style>
