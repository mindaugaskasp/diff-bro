<script setup lang="ts">
import DialogShell from '../../../../Shared/Ui/Dialog/DialogShell.vue'
import type { ComparisonStore } from '../ComparisonStore/ComparisonStore'

// The command line asked for a comparison with every tab in use. The
// message names the files, so this only says what to do about it.
defineProps<{ store: ComparisonStore }>()
</script>

<template>
  <DialogShell
    width="380px"
    :title="$t('cliBlockedDialog.noFreeTab')"
    @close="store.dismissCliBlocked()"
  >
    <p class="dialog-note">{{ store.cliBlocked }}</p>
    <template #actions>
      <button class="btn btn-primary" @click="store.dismissCliBlocked()">
        {{ $t('cliBlockedDialog.gotIt') }}
      </button>
    </template>
  </DialogShell>
</template>
