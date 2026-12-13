<script setup lang="ts">
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { SharingStore } from './SharingStore'

defineProps<{ store: SharingStore }>()
</script>

<template>
  <DialogShell
    width="440px"
    :title="$t('lan.share.couldNotSend')"
    @close="store.closeSendFailure()"
  >
    <p class="dialog-note">{{ $t('lan.share.couldNotSendNote') }}</p>
    <template #actions>
      <span class="spacer" />
      <button type="button" class="btn btn-ghost" @click="store.closeSendFailure()">
        {{ $t('common.close') }}
      </button>
      <button
        v-if="!store.sendFailure?.isSnippet"
        type="button"
        class="btn btn-primary"
        @click="store.createFileAfterFailure()"
      >
        {{ $t('share.diffDialog.createFile') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/SendFailedDialog.css"></style>
