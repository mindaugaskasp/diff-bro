import { type ComputedRef, computed, ref } from 'vue'
import { type Placement, type Ring, placeStep } from '../Domain/CoachMark/placeStep'
import type { ScreenRect } from '../Domain/CoachMark/ScreenRect'
import type { OnboardingStore } from './OnboardingStore'
import { useFrameFollow } from './useFrameFollow'
import type { TourStep } from '../Domain/Tour/TourStep'

interface CoachWiring {
  readonly measure: (selector: string) => ScreenRect | null
  readonly activeTabId: () => string | null
}

export interface CoachMarkView {
  readonly step: ComputedRef<TourStep | null>
  readonly rect: ComputedRef<ScreenRect | null>
  readonly rings: ComputedRef<readonly Ring[]>
  readonly visible: ComputedRef<boolean>
  remeasure: () => void
}

// The coach mark of the running step: it follows its target and hides
// while the target is off screen, or the step's tab is not in front.
export function useCoachMark(tour: OnboardingStore, wiring: CoachWiring): CoachMarkView {
  const current = computed(() => (tour.step && tour.step.inline !== true ? tour.step : null))
  const place = ref<Placement | null>(null)
  const isOnItsTab = (step: TourStep): boolean =>
    step.onTab !== true || wiring.activeTabId() === tour.tourTabId
  const placeOf = (step: TourStep): void => {
    place.value = isOnItsTab(step) ? placeStep(step, tour.examples, wiring.measure) : null
  }
  useFrameFollow(
    () => current.value,
    placeOf,
    () => {
      place.value = null
    }
  )
  const step = computed(() => place.value?.step ?? current.value)
  const rect = computed(() => place.value?.rect ?? null)
  return {
    step,
    rect,
    rings: computed(() => place.value?.rings ?? []),
    visible: computed(() => step.value !== null && rect.value !== null),
    remeasure: (): void => {
      if (current.value) placeOf(current.value)
      else place.value = null
    }
  }
}
