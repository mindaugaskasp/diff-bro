<script setup>
// `diffbro compare …` arrived with every tab in use. The files are named in the
// message, so this only has to say what to do about it.
import { useDiffStore } from '../../../App/Renderer/useDiffStore'
import DialogShell from '../../../Shared/Ui/DialogShell.vue'

const diff = useDiffStore()
</script>

<template>
  <DialogShell
    width="380px"
    :title="$t('cliBlockedDialog.noFreeTab')"
    @close="diff.dismissCliBlocked()"
  >
    <p class="dialog-note">{{ diff.cliBlocked }}</p>
    <template #actions>
      <button class="btn btn-primary" @click="diff.dismissCliBlocked()">
        {{ $t('cliBlockedDialog.gotIt') }}
      </button>
    </template>
  </DialogShell>
</template>
