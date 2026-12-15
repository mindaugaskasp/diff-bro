<script setup lang="ts">
import { ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { t } from '../../../Shared/Ui/Locale/t'
import { useErrorStore } from './useErrorStore'

const store = useErrorStore()
const isCopied = ref(false)

function close(): void {
  store.dismiss()
}

// Copy through main's clipboard: navigator.clipboard is blocked.
async function copyLog(): Promise<void> {
  const { content } = await window.api.readLog()
  await window.api.copyText(content || t('errorReportDialog.logIsEmpty'))
  isCopied.value = true
  setTimeout(() => {
    isCopied.value = false
  }, 1500)
}
const startCopy = (): void => void copyLog()
const reveal = (): void => void window.api.revealLog()
// Main anonymises the message for the issue's title; no URL leaves here.
const report = (): void => void window.api.reportIssue(store.lastError?.message)
</script>

<template>
  <DialogShell width="460px" :title="$t('errorReportDialog.somethingWentWrong')" @close="close">
    <p class="dialog-note">{{ $t('errorReportDialog.intro') }}</p>
    <p v-if="store.lastError" class="err-msg">{{ store.lastError.message }}</p>

    <template #actions>
      <button class="btn" @click="reveal">{{ $t('errorReportDialog.revealLog') }}</button>
      <button class="btn" @click="startCopy">
        {{ isCopied ? $t('common.copied') : $t('errorReportDialog.copyLog') }}
      </button>
      <button class="btn" @click="report">{{ $t('errorReportDialog.reportOnGitHub') }}</button>
      <button class="btn btn-primary" @click="close">{{ $t('errorReportDialog.dismiss') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ErrorReportDialog.css"></style>
