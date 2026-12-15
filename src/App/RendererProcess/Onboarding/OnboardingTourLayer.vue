<script setup lang="ts">
import { TourLayer } from '../../../Modules/Onboarding/renderer'
import { acceleratorKeys } from '../../../Shared/Kernel/acceleratorKeys'
import { MOD } from '../../../Shared/Ui/Keyboard/mod'
import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { computed } from 'vue'
import { useDailyTip } from './useDailyTip'
import { useOnboardingStore } from './useOnboardingStore'
import { useReleaseOffer } from './useReleaseOffer'
import { useSettingsStore } from '../Settings/useSettingsStore'
import { useTipShowMe } from './useTipShowMe'
import { useTourStep } from './useTourStep'

const tour = useOnboardingStore()
const settings = useSettingsStore()
const coach = useTourStep()
const ring = useTipShowMe()
const dailyTip = useDailyTip()
const releaseCard = useReleaseOffer()
const quickLookKeys = computed(() => acceleratorKeys(settings.quickLookShortcut, isMac))
const SAVE_KEYS = [MOD, 'S']
</script>

<template>
  <TourLayer
    :tour="tour"
    :coach="coach"
    :ring="ring"
    :daily-tip="dailyTip"
    :release-card="releaseCard"
    :quick-look-keys="quickLookKeys"
    :save-keys="SAVE_KEYS"
  />
</template>
