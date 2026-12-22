<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../Shared/Ui/Icons/AppIcon.vue'
import type { LanStore } from './LanStore'
import { useCountdown } from './useCountdown'
import type { PairingShown } from './PairingShown'

const props = defineProps<{ store: LanStore; request: PairingShown }>()

const isLive = computed(() => props.request.stage === 'show-code')
const timeLeft = useCountdown(() => props.request.expiresAt ?? 0)
</script>

<template>
  <div class="card" :class="{ faded: !isLive }" data-testid="lan-card">
    <div class="line">
      <span class="glyph-well" data-hue="received"
        ><AppIcon :name="isLive ? 'key' : 'clock'"
      /></span>
      <span class="text">
        <span class="top">
          <span class="name">
            {{ $t(isLive ? 'lan.code.title' : 'lan.bell.requestEnded', { name: request.name }) }}
          </span>
          <span class="time">{{ isLive ? $t('lan.bell.left', { time: timeLeft }) : '' }}</span>
        </span>
        <span class="body">{{ $t(isLive ? 'lan.bell.codeReady' : 'lan.bell.askAgain') }}</span>
      </span>
    </div>
    <div v-if="isLive" class="actions">
      <button type="button" class="btn btn-sm" @click="store.declineRequest(request)">
        {{ $t('lan.items.decline') }}
      </button>
      <button type="button" class="btn btn-sm" @click="store.showRequest(request)">
        {{ $t('lan.bell.showCode') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="./Styles/NotificationCard.css"></style>
