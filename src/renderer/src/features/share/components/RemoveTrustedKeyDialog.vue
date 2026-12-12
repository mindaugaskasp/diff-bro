<script setup>
// Confirms removing a trusted key. Opens on top of the trusted-keys manager
// (like AddTrustedKeyDialog); the manager re-fetches when this closes.
import { computed } from 'vue'
import { useShareStore } from '../shareStore'
import { useVaultStore } from '../../../../../App/Renderer/useVaultStore'
import { ago } from '../../../utils/relativeTime'
import DialogShell from '../../../../../Shared/Ui/DialogShell.vue'

const share = useShareStore()
const vault = useVaultStore()

// What this key has actually been sent. Removing it does nothing to those —
// they are already on someone else's machine — so the point of showing them is
// that the reader knows their exposure while they decide.
const sent = computed(() => vault.sharedWith(share.pendingUntrust?.fingerprint ?? ''))

async function confirm() {
  const k = share.pendingUntrust
  if (k) {
    if (share.lastAddedTrustedFp === k.fingerprint) share.lastAddedTrustedFp = null
    await window.api.removeTrusted(k.fingerprint)
  }
  share.pendingUntrust = null
}
function cancel() {
  share.pendingUntrust = null
}
</script>

<template>
  <DialogShell
    width="420px"
    :title="$t('share.removeTrustedKeyDialog.removeTrustedKey')"
    :is-closable="false"
    @close="cancel"
  >
    <i18n-t keypath="share.removeTrustedKeyDialog.confirm" tag="p" class="dialog-note">
      <template #name
        ><strong>“{{ share.pendingUntrust.label }}”</strong></template
      >
      <template #ext><code>.diffbrokey</code></template>
    </i18n-t>

    <div v-if="sent.length" class="sent">
      <p class="dialog-note">
        {{ $t('share.removeTrustedKeyDialog.alreadySealed', sent.length) }}
      </p>
      <ul class="sent-list">
        <li v-for="s in sent" :key="`${s.id}-${s.at}`">
          <span class="sent-name">{{ s.name }}</span>
          <span class="sent-when">{{ ago(s.at) }}</span>
        </li>
      </ul>
    </div>

    <template #actions>
      <button class="btn btn-destructive" @click="confirm">{{ $t('common.remove') }}</button>
      <button class="btn btn-ghost" @click="cancel">{{ $t('common.cancel') }}</button>
    </template>
  </DialogShell>
</template>

<style scoped src="./styles/RemoveTrustedKeyDialog.css"></style>
