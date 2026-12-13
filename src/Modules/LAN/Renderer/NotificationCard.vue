<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import { relativeAge } from '../Domain/Offer/relativeAge'
import type { LanStore, Offer, PairingShown } from './LanStore'
import { useCountdown } from './useCountdown'

const props = defineProps<{
  store: LanStore
  offer?: Offer | null
  request?: PairingShown | null
}>()

const isLive = computed(() => props.request?.stage === 'show-code')
const timeLeft = useCountdown(() => props.request?.expiresAt ?? 0)
const age = computed(() => relativeAge(props.offer?.receivedAt ?? 0, Date.now()))
const icon = computed(() => {
  if (props.request) return isLive.value ? 'key' : 'clock'
  return props.offer?.kind === 'snippet' ? 'code' : 'diff'
})

function decline(): void {
  if (props.offer) void props.store.declineOffer(props.offer.id)
  else if (props.request) props.store.declineRequest(props.request)
}

function open(): void {
  if (props.offer) void props.store.openOffer(props.offer.id)
  else if (props.request) props.store.showRequest(props.request)
}
</script>

<template>
  <div class="card" :class="{ faded: request && !isLive }" data-testid="lan-card">
    <div class="line">
      <span class="glyph-well" data-hue="received"><AppIcon :name="icon" /></span>
      <span class="text">
        <span class="top">
          <span class="name">
            <template v-if="request">
              {{ $t(isLive ? 'lan.code.title' : 'lan.bell.requestEnded', { name: request.name }) }}
            </template>
            <template v-else-if="offer">
              {{
                $t(offer.kind === 'snippet' ? 'lan.items.sharedSnippet' : 'lan.items.sharedDiff', {
                  name: offer.from
                })
              }}
            </template>
          </span>
          <span class="time">
            <template v-if="request">{{
              isLive ? $t('lan.bell.left', { time: timeLeft }) : ''
            }}</template>
            <template v-else>{{ $t(age.key, { n: age.count ?? 0 }) }}</template>
          </span>
        </span>
        <span class="body">
          {{ request ? $t(isLive ? 'lan.bell.codeReady' : 'lan.bell.askAgain') : offer?.name }}
        </span>
      </span>
    </div>
    <div v-if="offer || isLive" class="actions">
      <button type="button" class="btn btn-sm" @click="decline">
        {{ $t('lan.items.decline') }}
      </button>
      <button type="button" class="btn btn-sm" @click="open">
        {{ $t(offer ? 'lan.items.open' : 'lan.bell.showCode') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/NotificationCard.css"></style>
