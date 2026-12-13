import type { OnboardingState } from './OnboardingState'
import { tourStatus } from './tourStatus'

// The core tour is offered while an offer is pending and it never ran.
export function isOfferOpen(state: Pick<OnboardingState, 'offer' | 'tours'>): boolean {
  return state.offer && tourStatus(state.tours, 'core') === 'never'
}
