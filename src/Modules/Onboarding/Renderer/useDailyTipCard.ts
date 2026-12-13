import { type ComputedRef, type Ref, computed, watchEffect } from 'vue'
import { isTipQuiet } from '../Domain/Tip/isTipQuiet'
import type { Tip } from '../Domain/Tip/Tip'
import type { DialogDesk } from './DialogDesk'
import { followPaneTop } from './followPaneTop'
import type { OnboardingStore } from './OnboardingStore'
import { watchFront } from './watchFront'

export interface DailyTipView {
  readonly tip: ComputedRef<Tip | null>
  readonly visible: ComputedRef<boolean>
  readonly top: Ref<number>
}

const busyOf = (tour: OnboardingStore, desk: DialogDesk): Parameters<typeof isTipQuiet>[0] => ({
  isRunning: tour.isRunning,
  hasDoneCard: tour.doneCard !== null,
  hasReleaseCard: tour.releaseCard !== null || tour.pendingReleases.length > 0,
  isDialogOpen: desk.isDialogOpen(),
  isOffering: tour.isOffering,
  isFirstDay: tour.tips.since === tour.tipDue
})

// The daily tip: due the first time the window comes to the front on a
// new date, shown once the window is quiet.
export function useDailyTipCard(tour: OnboardingStore, desk: DialogDesk): DailyTipView {
  watchFront(tour)
  watchEffect(() => {
    if (tour.tipDue !== null && isTipQuiet(busyOf(tour, desk))) tour.presentTip()
  })
  const tip = computed(() => tour.tipOf(tour.tipCard))
  const visible = computed(() => tip.value !== null && !tour.isRunning && !desk.isDialogOpen())
  return { tip, visible, top: followPaneTop(visible) }
}
