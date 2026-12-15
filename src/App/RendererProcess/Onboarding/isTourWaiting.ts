import type { OnboardingStore } from '../../../Modules/Onboarding/renderer'

// Whether the running step waits for this event.
export function isTourWaiting(tour: OnboardingStore, event: string): boolean {
  return tour.step?.advanceOn === event
}
