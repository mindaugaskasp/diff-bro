import type { OnboardingState } from './OnboardingState'
import { SCHEMA } from './schema'

// What of the progress is written to the file.
export function storedOnboarding(state: OnboardingState): OnboardingState & { schema: number } {
  return {
    schema: SCHEMA,
    offerTours: state.offerTours,
    tours: state.tours,
    offer: state.offer,
    version: state.version,
    known: state.known,
    tips: state.tips
  }
}
