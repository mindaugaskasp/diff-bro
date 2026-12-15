<script setup lang="ts">
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'

// Asks before the clipboard is pasted into a comparison, or over one.
defineProps<{ isOverwrite: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <DialogShell
    width="420px"
    :title="
      isOverwrite
        ? $t('pasteConfirmDialog.overwritePastedText')
        : $t('pasteConfirmDialog.pasteDetected')
    "
    @close="$emit('cancel')"
  >
    <p v-if="isOverwrite" class="dialog-note">
      {{ $t('pasteToCompare.pasteConfirmDialog.bothSidesAlreadyHaveContent') }}
    </p>
    <p v-else class="dialog-note">
      {{ $t('pasteToCompare.pasteConfirmDialog.pasteYourClipboardIntoThe') }}
    </p>
    <template #actions>
      <button class="btn btn-ghost" @click="$emit('cancel')">{{ $t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="$emit('confirm')">
        {{ isOverwrite ? $t('pasteConfirmDialog.overwrite') : $t('pasteConfirmDialog.paste') }}
      </button>
    </template>
  </DialogShell>
</template>
