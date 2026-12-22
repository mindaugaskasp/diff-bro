<script setup lang="ts">
import { computed, onMounted } from 'vue'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import AddCodeDialog from './AddCodeDialog.vue'
import ConfirmCodeDialog from './ConfirmCodeDialog.vue'
import type { LanStore } from './LanStore'
import OfferDialog from './OfferDialog.vue'
import PairingResultDialog from './PairingResultDialog.vue'
import RevokedDialog from './RevokedDialog.vue'
import ShowCodeDialog from './ShowCodeDialog.vue'
import StopSharingDialog from './StopSharingDialog.vue'
import type { PairingShown } from './PairingShown'

const props = defineProps<{ store: LanStore; copyText: CopyText }>()

onMounted(() => props.store.init())

const ENTERING = ['connecting', 'enter-code']
const CONFIRMING = ['confirming', 'confirm']
const QUIET = ['added', 'waiting']
const isEntering = (pairing: PairingShown): boolean =>
  pairing.role === 'adder' && ENTERING.includes(pairing.stage)
const offer = computed(() => props.store.currentOffer())
</script>

<template>
  <template v-if="store.pairing">
    <AddCodeDialog v-if="isEntering(store.pairing)" :store="store" :pairing="store.pairing" />
    <ShowCodeDialog
      v-else-if="store.pairing.stage === 'show-code'"
      :store="store"
      :pairing="store.pairing"
      :copy-text="copyText"
    />
    <ConfirmCodeDialog
      v-else-if="CONFIRMING.includes(store.pairing.stage)"
      :store="store"
      :pairing="store.pairing"
    />
    <PairingResultDialog
      v-else-if="!QUIET.includes(store.pairing.stage)"
      :store="store"
      :pairing="store.pairing"
    />
  </template>
  <OfferDialog v-else-if="offer" :store="store" :offer="offer" />
  <StopSharingDialog v-if="store.confirmStop" :store="store" :person="store.confirmStop" />
  <RevokedDialog v-if="store.revokedBy" :store="store" :person="store.revokedBy" />
</template>
