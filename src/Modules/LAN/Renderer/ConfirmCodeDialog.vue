<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import type { LanStore, PairingShown } from './LanStore'
import { useCountdown } from './useCountdown'

const props = defineProps<{ store: LanStore; pairing: PairingShown }>()

const isHolder = computed(() => props.pairing.role === 'holder')
const remaining = useCountdown(() => props.pairing.expiresAt ?? 0)

function close(): void {
  if (isHolder.value) props.store.confirmAdd(false)
  else props.store.cancelPairing()
}
</script>

<template>
  <DialogShell
    width="440px"
    :title="$t(isHolder ? 'lan.confirm.title' : 'lan.confirm.waitingTitle', { name: pairing.name })"
    :should-close-on-escape="false"
    @close="close"
  >
    <div class="show-code">
      <p class="dialog-note">
        {{ $t(isHolder ? 'lan.confirm.note' : 'lan.confirm.waitingNote') }}
      </p>
      <div class="code-box confirm-box" data-testid="lan-confirm-code">
        <span class="code">{{ pairing.confirm }}</span>
      </div>
      <i18n-t keypath="lan.code.expires" tag="p" class="dialog-note expires">
        <template #time
          ><span class="time">{{ remaining }}</span></template
        >
      </i18n-t>
    </div>
    <template #actions>
      <span class="spacer" />
      <template v-if="isHolder">
        <button type="button" class="btn btn-ghost" @click="store.confirmAdd(false)">
          {{ $t('lan.confirm.decline') }}
        </button>
        <button type="button" class="btn btn-primary" @click="store.confirmAdd(true)">
          {{ $t('lan.confirm.add') }}
        </button>
      </template>
      <button v-else type="button" class="btn btn-ghost" @click="store.cancelPairing()">
        {{ $t('common.cancel') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/ShowCodeDialog.css"></style>
