<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { OnboardingStore } from '../OnboardingStore'
import TipCopy from './TipCopy.vue'
import type { DailyTipView } from '../DailyTipView'

const props = defineProps<{
  tour: OnboardingStore
  card: DailyTipView
  canShow: boolean
  keys: readonly string[]
}>()
const tip = computed(() => (props.card.visible.value ? props.card.tip.value : null))
</script>

<template>
  <div
    v-if="tip"
    class="daily-tip coach-card"
    role="status"
    :style="{ top: `${card.top.value}px` }"
    :data-daily-tip="tip.id"
  >
    <div class="dt-head">
      <span class="dt-kicker"><AppIcon name="bulb" />{{ $t('tips.kicker') }}</span>
      <button
        type="button"
        class="btn btn-icon"
        :aria-label="$t('tips.close')"
        :data-tip="$t('tips.close')"
        @click="tour.closeTip()"
      >
        <AppIcon name="x" />
      </button>
    </div>
    <p class="dt-title">{{ $t(tip.titleKey) }}</p>
    <TipCopy :tip="tip" :keys="keys" class="dt-body" />
    <div class="dt-foot">
      <button type="button" class="link-btn dt-off" @click="tour.setShowTips(false)">
        {{ $t('tips.off') }}
      </button>
      <span class="dt-actions">
        <button type="button" class="btn btn-sm btn-ghost" @click="tour.knowTip()">
          {{ $t('tips.knew') }}
        </button>
        <button v-if="canShow" type="button" class="btn btn-sm btn-primary" @click="tour.showTip()">
          {{ $t('tips.showMe') }}
        </button>
      </span>
    </div>
  </div>
</template>

<style scoped src="../Styles/DailyTipCard.css"></style>
