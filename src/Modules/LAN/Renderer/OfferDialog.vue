<script setup lang="ts">
import { computed, ref } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import DialogShell from '../../../Shared/Ui/Dialog/DialogShell.vue'
import { daysLeft } from '../Domain/Offer/daysLeft'
import type { LanStore } from './LanStore'
import SilenceMenu from './SilenceMenu.vue'
import type { Offer } from './Offer'

const props = defineProps<{ store: LanStore; offer: Offer }>()

const isSnippet = computed(() => props.offer.kind === 'snippet')
const days = computed(() => daysLeft(props.offer.expiresAt, Date.now()))
const isMenuOpen = ref(false)
</script>

<template>
  <DialogShell
    size="medium"
    :should-close-on-escape="!isMenuOpen"
    :title="
      $t(isSnippet ? 'lan.items.sharedSnippet' : 'lan.items.sharedDiff', { name: offer.from })
    "
    @close="store.dismissOffers()"
  >
    <div class="offer">
      <span class="glyph-well" data-hue="received"
        ><AppIcon :name="isSnippet ? 'code' : 'diff'"
      /></span>
      <span class="offer-text">
        <span class="offer-name">{{ offer.name }}</span>
        <span class="offer-meta">{{ $t('lan.items.deletesIn', days) }}</span>
      </span>
      <span v-if="store.offerQueue.length > 1" class="count-pill">
        {{ $t('lan.items.ofTotal', { n: 1, total: store.offerQueue.length }) }}
      </span>
    </div>
    <template #actions>
      <SilenceMenu :store="store" @open="isMenuOpen = $event" />
      <span class="spacer" />
      <button type="button" class="btn btn-ghost" @click="store.declineOffer(offer.id)">
        {{ $t('lan.items.decline') }}
      </button>
      <button type="button" class="btn btn-primary" @click="store.openOffer(offer.id)">
        {{ $t('lan.items.open') }}
      </button>
    </template>
  </DialogShell>
</template>

<style scoped src="./Styles/OfferDialog.css"></style>
