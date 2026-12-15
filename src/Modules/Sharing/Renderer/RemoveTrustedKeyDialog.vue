<script setup lang="ts">
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { SharingStore } from './SharingStore'

// What was already sealed for the key is shown before it is let go: those
// files stay readable to whoever holds it.
defineProps<{
  store: SharingStore
  sent: readonly { id: string; name: string; at: number }[]
  ago: (time: number) => string
}>()
</script>

<template>
  <DialogShell
    width="420px"
    :title="$t('share.removeTrustedKeyDialog.removeTrustedKey')"
    :is-closable="false"
    @close="store.cancelRemoval()"
  >
    <i18n-t keypath="share.removeTrustedKeyDialog.confirm" tag="p" class="dialog-note">
      <template #name
        ><strong>“{{ store.pendingRemoval?.label }}”</strong></template
      >
      <template #ext><code>.diffbrokey</code></template>
    </i18n-t>

    <div v-if="sent.length" class="sent">
      <p class="dialog-note">
        {{ $t('share.removeTrustedKeyDialog.alreadySealed', sent.length) }}
      </p>
      <ul class="sent-list">
        <li v-for="sealed in sent" :key="`${sealed.id}-${sealed.at}`">
          <span class="sent-name">{{ sealed.name }}</span>
          <span class="sent-when">{{ ago(sealed.at) }}</span>
        </li>
      </ul>
    </div>

    <template #actions>
      <button class="btn btn-ghost" @click="store.cancelRemoval()">
        {{ $t('common.cancel') }}
      </button>
      <button class="btn btn-destructive" @click="store.removePending()">
        {{ $t('common.remove') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/RemoveTrustedKeyDialog.css"></style>
