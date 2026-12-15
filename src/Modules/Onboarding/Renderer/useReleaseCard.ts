import { type ComputedRef, computed, watchEffect } from 'vue'
import { compareVersions } from '../Domain/Release/compareVersions'
import { releaseOffer } from '../Domain/Release/releaseOffer'
import type { Tour } from '../Domain/Tour/Tour'
import type { DialogDesk } from './DialogDesk'
import type { OnboardingStore } from './OnboardingStore'

export interface ReleaseCardView {
  readonly cardTours: ComputedRef<Tour[]>
  // The tour of a card offering one.
  readonly single: ComputedRef<Tour | null>
  // The newest release the card speaks for.
  readonly version: ComputedRef<string>
  readonly visible: ComputedRef<boolean>
}

// The card after an update: it waits for a quiet moment, then shows once.
export function useReleaseCard(tour: OnboardingStore, desk: DialogDesk): ReleaseCardView {
  watchEffect(() => {
    if (tour.releaseCard !== null) return
    const ids = releaseOffer(tour.pendingReleases, {
      isRunning: tour.isRunning,
      isDialogOpen: desk.isDialogOpen(),
      hasDoneCard: tour.doneCard !== null
    })
    if (ids.length > 0) tour.presentReleases(ids)
  })
  const cardTours = computed(() =>
    (tour.releaseCard ?? []).map((id) => tour.tourOf(id)).filter((card) => card !== null)
  )
  return {
    cardTours,
    single: computed(() => {
      const [only, ...rest] = cardTours.value
      return rest.length === 0 ? (only ?? null) : null
    }),
    version: computed(
      () =>
        cardTours.value
          .map((card) => card.introducedIn)
          .toSorted(compareVersions)
          .at(-1) ?? ''
    ),
    visible: computed(() => cardTours.value.length > 0 && !tour.isRunning && !desk.isDialogOpen())
  }
}
