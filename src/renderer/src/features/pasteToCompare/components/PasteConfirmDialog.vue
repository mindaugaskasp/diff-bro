<script setup>
import { computed } from 'vue'
import { usePasteToCompareStore } from '../../../../../App/Renderer/usePasteToCompareStore'
import DialogShell from '../../../../../Shared/Ui/DialogShell.vue'

const paste = usePasteToCompareStore()
const overwrite = computed(() => paste.prompt === 'overwrite')

function confirm() {
  if (overwrite.value) paste.confirmOverwrite()
  else paste.confirmEnter()
}
</script>

<template>
  <DialogShell
    width="420px"
    :title="
      overwrite
        ? $t('pasteConfirmDialog.overwritePastedText')
        : $t('pasteConfirmDialog.pasteDetected')
    "
    @close="paste.cancel()"
  >
    <p v-if="overwrite" class="dialog-note">
      {{ $t('pasteToCompare.pasteConfirmDialog.bothSidesAlreadyHaveContent') }}
    </p>
    <p v-else class="dialog-note">
      {{ $t('pasteToCompare.pasteConfirmDialog.pasteYourClipboardIntoThe') }}
    </p>
    <template #actions>
      <button class="btn btn-ghost" @click="paste.cancel()">{{ $t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="confirm">
        {{ overwrite ? $t('pasteConfirmDialog.overwrite') : $t('pasteConfirmDialog.paste') }}
      </button>
    </template>
  </DialogShell>
</template>
