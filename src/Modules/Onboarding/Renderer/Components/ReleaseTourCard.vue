<script setup lang="ts">
import { computed } from 'vue'
import { activeLocale } from '../../../../Shared/Ui/Locale/activeLocale'
import AppIcon from '../../../../Shared/Ui/Icons/AppIcon.vue'
import { t } from '../../../../Shared/Ui/Locale/t'
import type { OnboardingStore } from '../OnboardingStore'
import type { ReleaseCardView } from '../ReleaseCardView'

const props = defineProps<{ tour: OnboardingStore; card: ReleaseCardView }>()

const cardTours = computed(() => props.card.cardTours.value)
const single = computed(() => props.card.single.value)
const names = computed(() =>
  new Intl.ListFormat(activeLocale(), { type: 'conjunction' }).format(
    cardTours.value.map((entry) => t(entry.nameKey))
  )
)
</script>

<template>
  <div v-if="card.visible.value" class="release-card coach-card" role="status" data-release-card>
    <div class="rc-head">
      <span class="rc-kicker">
        <AppIcon name="sparkle" />{{
          $t('onboarding.release.newIn', { version: card.version.value })
        }}
      </span>
      <button
        type="button"
        class="btn btn-icon"
        :aria-label="$t('onboarding.release.close')"
        :data-tip="$t('onboarding.release.close')"
        @click="tour.dismissReleases()"
      >
        <AppIcon name="x" />
      </button>
    </div>
    <template v-if="single">
      <p class="rc-title">{{ $t(single.nameKey) }}</p>
      <p class="rc-body">{{ $t(single.summaryKey, { count: single.steps.length }) }}</p>
    </template>
    <template v-else>
      <p class="rc-title">{{ $t('onboarding.release.many', cardTours.length) }}</p>
      <p class="rc-body">{{ names }}</p>
    </template>
    <div class="rc-actions">
      <button type="button" class="btn btn-sm btn-ghost" @click="tour.laterReleases()">
        {{ $t('onboarding.release.later') }}
      </button>
      <button
        v-if="single"
        type="button"
        class="btn btn-sm btn-primary"
        @click="tour.showReleaseTour()"
      >
        {{ $t('onboarding.release.showMe', single.steps.length) }}
      </button>
      <button v-else type="button" class="btn btn-sm btn-primary" @click="tour.openReleaseTours()">
        {{ $t('onboarding.release.showTours') }}
      </button>
    </div>
  </div>
</template>

<style scoped src="../Styles/ReleaseTourCard.css"></style>
