<script setup lang="ts">
import { computed } from 'vue'
import type { LanStore } from './LanStore'
import OfferCard from './OfferCard.vue'
import RequestCard from './RequestCard.vue'

const props = defineProps<{ store: LanStore }>()

const isEmpty = computed(() => props.store.offers.length === 0 && props.store.requests.length === 0)
const headerKey = computed(() => {
  if (!props.store.hasPopups) return 'lan.bell.popupsOff'
  return props.store.isSilenced() ? 'lan.bell.silenced' : 'lan.bell.waiting'
})
</script>

<template>
  <div
    class="popover notifications"
    role="dialog"
    :aria-label="$t('lan.bell.title')"
    @pointerdown.stop
  >
    <div class="head">
      <span class="title">{{ $t('lan.bell.title') }}</span>
      <span v-if="!isEmpty || store.isSilenced()" class="meta">
        {{ $t(headerKey, { n: store.offers.length, time: store.silencedUntilText() }) }}
      </span>
    </div>
    <p v-if="isEmpty" class="empty">{{ $t('lan.bell.empty') }}</p>
    <RequestCard
      v-for="request in store.requests"
      :key="request.id ?? request.fp"
      :store="store"
      :request="request"
    />
    <OfferCard v-for="offer in store.offers" :key="offer.id" :store="store" :offer="offer" />
  </div>
</template>

<style scoped src="./Styles/NotificationList.css"></style>
