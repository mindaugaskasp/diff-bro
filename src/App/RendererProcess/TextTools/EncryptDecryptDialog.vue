<script setup lang="ts">
import { computed } from 'vue'
import {
  TOOL_DIALOG_KEY,
  TOOL_DIALOG_SIZE,
  useToolDraft
} from '../../../Modules/TextTools/renderer'
import PassphraseField from '../../../Shared/Ui/Control/PassphraseField.vue'
import SegmentedControl from '../../../Shared/Ui/Control/SegmentedControl.vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useDiffStore } from '../Comparison/useDiffStore'
import { useFileTextDrop } from '../Drop/useFileTextDrop'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { type CryptDirection, useTextCrypt } from './useTextCrypt'
import { useUiStore } from '../Window/useUiStore'

const store = useDiffStore()
const shell = useUiStore()
const settings = useSettingsStore()
const input = useToolDraft('crypt.input')
const { onDropFile } = useFileTextDrop((text) => {
  input.value = text
})
const crypt = useTextCrypt(window.api, input)
const { output, passphrase, keyMode, rawKey, rawIv, error, isBusy, takeOutput } = crypt

const directions = computed(() => [
  { id: 'encrypt' as const, label: t('encryptDecryptDialog.modeEncrypt') },
  { id: 'decrypt' as const, label: t('encryptDecryptDialog.modeDecrypt') }
])
const direction = computed<CryptDirection>({
  get: () => crypt.direction.value,
  set: crypt.chooseDirection
})
const startRun = (): void => void crypt.run()
const isHoldingInput = computed(() =>
  [input.value, passphrase.value, rawKey.value, rawIv.value].some((typed) => typed !== '')
)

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
    size="large"
    is-resizable
    :is-maximized="settings.maximizeDialogs"
    :should-close-on-backdrop="!isHoldingInput"
    :initial-size="settings.dialogSize(TOOL_DIALOG_KEY) ?? TOOL_DIALOG_SIZE"
    :title="$t('encryptDecryptDialog.encryptDecryptText')"
    @close="close"
    @resize="(size) => settings.setDialogSize(TOOL_DIALOG_KEY, size)"
  >
    <SegmentedControl v-model:picked="direction" :options="directions" />
    <p class="dialog-note">
      {{ $t('encryptDecryptDialog.authenticatedNote') }}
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
          <option value="rawkey" :disabled="direction === 'encrypt'">
            {{ $t('encryptDecryptDialog.rawKeyAES256CBC') }}
          </option>
        </select>
      </label>
    </div>
    <div v-if="keyMode === 'passphrase'" class="row">
      <PassphraseField
        v-model="passphrase"
        class="grow"
        :label="$t('encryptDecryptDialog.passphrase')"
      />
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
      <button class="btn btn-primary" :disabled="isBusy || !input" @click="startRun">
        {{
          direction === 'encrypt'
            ? $t('encryptDecryptDialog.encrypt')
            : $t('encryptDecryptDialog.decrypt')
        }}
      </button>
    </div>
    <label>
      {{ $t('encryptDecryptDialog.output') }}
      <textarea :value="output" readonly spellcheck="false"></textarea>
    </label>
    <p v-if="error" class="error">{{ error }}</p>
    <template #actions>
      <button class="btn" :disabled="!output" @click="takeOutput">
        {{ $t('encryptDecryptDialog.useOutputAsInput') }}
      </button>
      <button class="btn" :disabled="!output" @click="startCopy">
        {{ $t('encryptDecryptDialog.copyOutput') }}
      </button>
      <button class="btn" @click="close">{{ $t('common.close') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/EncryptDecryptDialog.css"></style>
