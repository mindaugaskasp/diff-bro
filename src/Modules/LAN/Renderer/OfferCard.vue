<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { relativeAge } from '../Domain/Offer/relativeAge'
import type { LanStore } from './LanStore'
import type { Offer } from './Offer'

const props = defineProps<{ store: LanStore; offer: Offer }>()

const isSnippet = computed(() => props.offer.kind === 'snippet')
const age = computed(() => relativeAge(props.offer.receivedAt, Date.now()))
</script>

<template>
  <div class="card" data-testid="lan-card">
    <div class="line">
      <span class="glyph-well" data-hue="received"
        ><AppIcon :name="isSnippet ? 'code' : 'diff'"
      /></span>
      <span class="text">
        <span class="top">
          <span class="name">
            {{
              $t(isSnippet ? 'lan.items.sharedSnippet' : 'lan.items.sharedDiff', {
                name: offer.from
              })
            }}
          </span>
          <span class="time">{{ $t(age.key, { n: age.count ?? 0 }) }}</span>
        </span>
        <span class="body">{{ offer.name }}</span>
      </span>
    </div>
    <div class="actions">
      <button type="button" class="btn btn-sm" @click="store.declineOffer(offer.id)">
        {{ $t('lan.items.decline') }}
      </button>
      <button type="button" class="btn btn-sm" @click="store.openOffer(offer.id)">
        {{ $t('lan.items.open') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/NotificationCard.css"></style>
