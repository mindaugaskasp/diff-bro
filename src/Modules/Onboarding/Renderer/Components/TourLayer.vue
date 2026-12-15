<script setup lang="ts">
import { computed } from 'vue'
import type { OnboardingStore } from '../OnboardingStore'
import type { CoachMarkView } from '../useCoachMark'
import type { DailyTipView } from '../useDailyTipCard'
import type { ReleaseCardView } from '../useReleaseCard'
import type { TipRingView } from '../useTipRing'
import CoachMark from './CoachMark.vue'
import DailyTipCard from './DailyTipCard.vue'
import ReleaseTourCard from './ReleaseTourCard.vue'
import TargetRing from './TargetRing.vue'
import TipShowMe from './TipShowMe.vue'
import TourDoneCard from './TourDoneCard.vue'

// Everything the tours and tips draw over the window.
const props = defineProps<{
  tour: OnboardingStore
  coach: CoachMarkView
  ring: TipRingView
  dailyTip: DailyTipView
  releaseCard: ReleaseCardView
  quickLookKeys: readonly string[]
  saveKeys: readonly string[]
}>()

const placed = computed(() => {
  const { step, rect } = props.coach
  return step.value && rect.value ? { step: step.value, rect: rect.value } : null
})
const coachKeys = computed(() =>
  placed.value?.step.id === 'save' ? props.saveKeys : props.quickLookKeys
)
const ringed = computed(() => {
  const { tip, rect } = props.ring
  const show = tip.value?.show
  return tip.value && show && rect.value ? { id: tip.value.id, show, rect: rect.value } : null
})
</script>

<template>
  <template v-if="placed">
    <TargetRing
      v-for="(ownRing, place) in coach.rings.value"
      :key="place"
      :rect="ownRing.rect"
      :is-zone="ownRing.zone"
    />
    <CoachMark
      :step="placed.step"
      :label-key="tour.labelKey"
      :step-number="tour.stepNumber"
      :step-count="tour.stepCount"
      :rect="placed.rect"
      :keys="coachKeys"
      @skip="tour.skip()"
      @action="tour.fillSample()"
    />
  </template>
  <TourDoneCard
    v-if="tour.doneCard"
    :tour="tour"
    :tour-id="tour.doneCard"
    @close="tour.dismissDone()"
    @start="tour.startTour($event)"
  />
  <ReleaseTourCard :tour="tour" :card="releaseCard" />
  <DailyTipCard
    :tour="tour"
    :card="dailyTip"
    :can-show="ring.canShow.value"
    :keys="quickLookKeys"
  />
  <TipShowMe v-if="ringed" :tip-id="ringed.id" :show="ringed.show" :rect="ringed.rect" />
</template>
