import type { Tour } from '../Domain/Tour/Tour'
import type { OnboardingStoreState } from './OnboardingStoreState'

// The tour running, as the registry holds it.
export function coachTourOf(
  state: Pick<OnboardingStoreState, 'running' | 'registry'>
): Tour | null {
  const { running } = state
  return running ? (state.registry.find((tour) => tour.id === running.id) ?? null) : null
}
