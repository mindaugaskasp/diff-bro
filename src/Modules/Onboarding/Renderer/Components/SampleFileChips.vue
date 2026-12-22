<script setup lang="ts">
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { SAMPLE_NAMES } from '../../Domain/Sample/sampleNames'
import type { OnboardingStore } from '../OnboardingStore'

defineProps<{ tour: OnboardingStore }>()
defineEmits<{ drag: [transfer: DataTransfer | null] }>()
</script>

<template>
  <section v-if="tour.isOffering" class="sample-offer" data-tour="sample-chips">
    <p class="so-label">{{ $t('onboarding.tryIt', { step: 1, count: tour.stepCount }) }}</p>
    <p class="so-title">{{ $t('onboarding.core.drop.title') }}</p>
    <ul class="so-chips">
      <li
        v-for="name in SAMPLE_NAMES"
        :key="name"
        class="so-chip"
        draggable="true"
        @dragstart="$emit('drag', $event.dataTransfer)"
      >
        <AppIcon name="file" />
        <span>{{ name }}</span>
      </li>
    </ul>
    <p class="so-actions">
      <button type="button" class="btn btn-sm" @click="tour.loadSample()">
        {{ $t('onboarding.core.drop.load') }}
      </button>
      <button type="button" class="btn btn-sm btn-ghost" @click="tour.skip()">
        {{ $t('onboarding.skip') }}
      </button>
    </p>
  </section>
</template>

<style scoped src="../Styles/SampleFileChips.css"></style>
