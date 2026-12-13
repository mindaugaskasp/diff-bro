<script setup>
import { computed } from 'vue'
import { useOnboardingStore } from '../../../../../App/Renderer/useOnboardingStore'
import { useTourStep } from '../../../../../App/Renderer/useTourStep'
import { useTipShowMe } from '../../../../../App/Renderer/useTipShowMe'
import { useSettingsStore } from '../../../../../App/Renderer/useSettingsStore'
import { acceleratorKeys } from '../../../../../Shared/Kernel/acceleratorKeys'
import { MOD, isMac } from '../../../keys'
import CoachMark from './CoachMark.vue'
import TargetRing from './TargetRing.vue'
import TourDoneCard from './TourDoneCard.vue'
import ReleaseTourCard from './ReleaseTourCard.vue'
import DailyTipCard from './DailyTipCard.vue'
import TipShowMe from './TipShowMe.vue'

const tour = useOnboardingStore()
const settings = useSettingsStore()
const { step, rect, rings, visible } = useTourStep()
const showMe = useTipShowMe()
const keys = computed(() =>
  step.value?.id === 'save' ? [MOD, 'S'] : acceleratorKeys(settings.quickLookShortcut, isMac)
)
</script>

<template>
  <template v-if="visible">
    <TargetRing v-for="(ring, i) in rings" :key="i" :rect="ring.rect" :zone="ring.zone" />
    <CoachMark
      :step="step"
      :label-key="tour.labelKey"
      :number="tour.stepNumber"
      :count="tour.stepCount"
      :rect="rect"
      :keys="keys"
      @skip="tour.skip()"
      @action="tour.fillSample()"
    />
  </template>
  <TourDoneCard
    v-if="tour.doneCard"
    :tour-id="tour.doneCard"
    @close="tour.dismissDone()"
    @start="tour.startTour($event)"
  />
  <ReleaseTourCard />
  <DailyTipCard :can-show="showMe.canShow.value" />
  <TipShowMe v-if="showMe.visible.value" :tip="showMe.tip.value" :rect="showMe.rect.value" />
</template>
