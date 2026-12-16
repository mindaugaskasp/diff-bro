<script setup lang="ts">
import { ref } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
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
  <DialogShell size="medium" :title="$t('errorReportDialog.somethingWentWrong')" @close="close">
    <p class="dialog-note">{{ $t('errorReportDialog.intro') }}</p>
    <div v-if="store.lastError" class="err-box">
      <p class="err-msg">{{ store.lastError.message }}</p>
      <button
        type="button"
        class="btn btn-icon err-copy"
        :aria-label="$t('errorReportDialog.copyLog')"
        :data-tip="isCopied ? $t('common.copied') : $t('errorReportDialog.copyLog')"
        @click="startCopy"
      >
        <AppIcon :name="isCopied ? 'check' : 'copy'" />
      </button>
    </div>

    <template #actions>
      <button class="btn" @click="reveal">{{ $t('errorReportDialog.revealLog') }}</button>
      <button class="btn" @click="report">{{ $t('errorReportDialog.reportOnGitHub') }}</button>
      <button class="btn btn-primary" @click="close">{{ $t('common.close') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ErrorReportDialog.css"></style>
