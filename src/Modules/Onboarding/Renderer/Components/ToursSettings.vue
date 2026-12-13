<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import SettingToggle from '../../../../Shared/Ui/Control/SettingToggle.vue'
import type { OnboardingStore } from '../OnboardingStore'
import TourRow from './TourRow.vue'

const props = defineProps<{ tour: OnboardingStore }>()
defineEmits<{ take: [id: string] }>()

const NOTICE_MS = 2500
const isBroughtBack = ref(false)
const timer = { id: 0 }
function bringBack(): void {
  props.tour.bringBackTips()
  isBroughtBack.value = true
  window.clearTimeout(timer.id)
  timer.id = window.setTimeout(() => {
    isBroughtBack.value = false
  }, NOTICE_MS)
}
onBeforeUnmount(() => {
  window.clearTimeout(timer.id)
})
</script>

<template>
  <section class="tours-settings" data-tour="tours-page">
    <h4>{{ $t('settingsTours.title') }}</h4>
    <p class="ts-intro">{{ $t('settingsTours.intro') }}</p>
    <TourRow
      v-for="row in tour.tourRows.tours"
      :key="row.id"
      :row="row"
      :is-disabled="tour.isRunning"
      @take="$emit('take', $event)"
    />
    <template v-for="group in tour.tourRows.releases" :key="group.version">
      <h5 class="ts-sub">{{ $t('settingsTours.newIn', { version: group.version }) }}</h5>
      <TourRow
        v-for="row in group.rows"
        :key="row.id"
        :row="row"
        :is-disabled="tour.isRunning"
        @take="$emit('take', $event)"
      />
    </template>
    <h5 class="ts-sub">{{ $t('settingsTours.afterUpdate') }}</h5>
    <SettingToggle :is-checked="tour.offerTours" @change="tour.setOfferTours">
      {{ $t('settingsTours.offerTours') }}
    </SettingToggle>
    <h5 class="ts-sub">{{ $t('settingsTours.dailyTips') }}</h5>
    <SettingToggle :is-checked="tour.tips.on" @change="tour.setShowTips">
      {{ $t('settingsTours.showTips') }}
    </SettingToggle>
    <p class="ts-bring-back">
      <button
        type="button"
        class="btn btn-sm"
        :disabled="!tour.tips.known.length"
        @click="bringBack"
      >
        {{ $t('settingsTours.bringBack') }}
      </button>
      <span v-if="isBroughtBack" class="ts-notice" role="status">
        {{ $t('settingsTours.broughtBack') }}
      </span>
    </p>
  </section>
</template>

<style scoped src="../Styles/ToursSettings.css"></style>
