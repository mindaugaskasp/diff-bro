<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import type { OnboardingStore } from '../OnboardingStore'

const props = defineProps<{ tour: OnboardingStore; tourId: string }>()
defineEmits<{ close: []; start: [id: string] }>()

const card = computed(() => props.tour.tourOf(props.tourId)?.doneCard ?? null)
const nextTours = computed(() =>
  (card.value?.next ?? []).map((id) => props.tour.tourOf(id)).filter((next) => next !== null)
)
</script>

<template>
  <div v-if="card" class="tour-done coach-card" role="status" :data-tour-done="tourId">
    <div class="td-head">
      <p class="td-title">{{ $t(card.titleKey) }}</p>
      <button
        type="button"
        class="btn btn-icon"
        :aria-label="$t('onboarding.core.done.close')"
        :data-tip="$t('onboarding.core.done.close')"
        @click="$emit('close')"
      >
        <AppIcon name="x" />
      </button>
    </div>
    <p v-if="card.bodyKey" class="td-body">{{ $t(card.bodyKey) }}</p>
    <p v-if="nextTours.length" class="td-next">
      <button
        v-for="next in nextTours"
        :key="next.id"
        type="button"
        class="btn btn-sm"
        @click="$emit('start', next.id)"
      >
        {{ $t(next.nameKey) }}
      </button>
    </p>
    <p v-if="card.footKey" class="td-foot">{{ $t(card.footKey) }}</p>
  </div>
</template>

<style scoped src="../Styles/TourDoneCard.css"></style>
