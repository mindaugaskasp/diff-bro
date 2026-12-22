<script setup lang="ts">
import { computed } from 'vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { pairingEndText } from '../Domain/Pairing/pairingEndText'
import type { LanStore } from './LanStore'
import type { PairingShown } from './PairingShown'

const props = defineProps<{ store: LanStore; pairing: PairingShown }>()

const ended = computed(() => pairingEndText(props.pairing))
</script>

<template>
  <DialogShell
    v-if="ended"
    size="medium"
    :title="$t(ended.title, { name: pairing.name })"
    @close="store.dismissPairing()"
  >
    <p v-if="ended.note" class="dialog-note">{{ $t(ended.note, { name: pairing.name }) }}</p>
    <template #actions>
      <span class="spacer" />
      <template v-if="ended.action">
        <button type="button" class="btn btn-ghost" @click="store.dismissPairing()">
          {{ $t('common.close') }}
        </button>
        <button type="button" class="btn btn-primary" @click="store.retryPairing()">
          {{ $t('lan.result.tryAgain') }}
        </button>
      </template>
      <button v-else type="button" class="btn btn-primary" @click="store.dismissPairing()">
        {{ $t('common.close') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/PairingResultDialog.css"></style>
