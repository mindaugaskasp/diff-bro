<script setup lang="ts">
import {
  TOOL_DIALOG_KEY,
  TOOL_DIALOG_SIZE,
  useToolDraft
} from '../../../Modules/TextTools/renderer'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useFileTextDrop } from '../Drop/useFileTextDrop'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTextCrypt } from './useTextCrypt'
import { useUiStore } from '../Window/useUiStore'

const store = useDiffStore()
const shell = useUiStore()
const settings = useSettingsStore()
const input = useToolDraft('crypt.input')
const { onDropFile } = useFileTextDrop((text) => {
  input.value = text
})
const { output, passphrase, keyMode, rawKey, rawIv, error, isBusy, encrypt, decrypt, takeOutput } =
  useTextCrypt(window.api, input)

const startEncrypt = (): void => void encrypt()
const startDecrypt = (): void => void decrypt()

async function copyOutput(): Promise<void> {
  await window.api.copyText(output.value)
  store.showNotice(t('encryptDecryptDialog.copied'))
}
const startCopy = (): void => void copyOutput()

function close(): void {
  shell.showCryptDialog = false
}
</script>

<template>
  <DialogShell
    is-resizable
    :is-maximized="settings.maximizeDialogs"
    should-close-on-backdrop
    :initial-size="settings.dialogSize(TOOL_DIALOG_KEY) ?? TOOL_DIALOG_SIZE"
    :title="$t('encryptDecryptDialog.encryptDecryptText')"
    @close="close"
    @resize="(size) => settings.setDialogSize(TOOL_DIALOG_KEY, size)"
  >
    <p class="dialog-note">
      {{ $t('encryptDecryptDialog.localOnlyThePassphraseAnd') }}
    </p>
    <label>
      {{ $t('encryptDecryptDialog.input') }}
      <textarea
        v-model="input"
        spellcheck="false"
        :placeholder="$t('encryptDecryptDialog.plainTextToEncryptOr')"
        @dragover.capture.prevent.stop
        @drop.capture.prevent.stop="onDropFile"
      ></textarea>
    </label>
    <div class="row">
      <label class="grow">
        {{ $t('encryptDecryptDialog.keyType') }}
        <select v-model="keyMode">
          <option value="passphrase">
            {{ $t('encryptDecryptDialog.passphraseAES256GCMAuthenticated') }}
          </option>
          <option value="rawkey">{{ $t('encryptDecryptDialog.rawKeyAES256CBC') }}</option>
        </select>
      </label>
    </div>
    <div v-if="keyMode === 'passphrase'" class="row">
      <label class="grow">
        {{ $t('encryptDecryptDialog.passphrase') }}
        <input v-model="passphrase" type="password" autocomplete="off" spellcheck="false" />
      </label>
    </div>
    <template v-else>
      <div class="row">
        <label class="grow">
          {{ $t('encryptDecryptDialog.key') }}
          <span class="hint">{{ $t('encryptDecryptDialog.hexOrBase64') }}</span>
          <input
            v-model="rawKey"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="$t('encryptDecryptDialog.32Bytes64HexOr')"
          />
        </label>
        <label class="grow">
          {{ $t('encryptDecryptDialog.iV') }}
          <span class="hint">{{ $t('encryptDecryptDialog.hexOrBase64') }}</span>
          <input
            v-model="rawIv"
            type="text"
            autocomplete="off"
            spellcheck="false"
            :placeholder="$t('encryptDecryptDialog.16Bytes32HexOr')"
          />
        </label>
      </div>
      <p class="warn">
        <i18n-t keypath="encryptDecryptDialog.unauthenticatedNote" tag="span">
          <template #word
            ><strong>{{ $t('encryptDecryptDialog.unauthenticated') }}</strong></template
          >
        </i18n-t>
      </p>
    </template>
    <div class="dialog-actions">
      <button
        v-if="keyMode === 'passphrase'"
        class="btn btn-primary"
        :disabled="isBusy || !input"
        @click="startEncrypt"
      >
        {{ $t('encryptDecryptDialog.encrypt') }}
      </button>
      <button class="btn btn-primary" :disabled="isBusy || !input" @click="startDecrypt">
        {{ $t('encryptDecryptDialog.decrypt') }}
      </button>
    </div>
    <label>
      {{ $t('encryptDecryptDialog.output') }}
      <textarea v-model="output" readonly spellcheck="false"></textarea>
    </label>
    <p v-if="error" class="error">{{ error }}</p>
    <template #actions>
      <button class="btn" :disabled="!output" @click="takeOutput">
        {{ $t('encryptDecryptDialog.useOutputAsInput') }}
      </button>
      <button class="btn" :disabled="!output" @click="startCopy">
        {{ $t('encryptDecryptDialog.copyOutput') }}
      </button>
      <button class="btn btn-ghost" @click="close">{{ $t('common.close') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/EncryptDecryptDialog.css"></style>
