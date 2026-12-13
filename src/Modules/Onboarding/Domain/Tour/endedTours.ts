import type { TourOutcome } from '../Progress/OnboardingState'

// The tours once one ended: a tour done stays done, skipped later or not.
export function endedTours(
  ...[tours, id, outcome]: [Readonly<Record<string, TourOutcome>>, string, TourOutcome]
): Record<string, TourOutcome> {
  return { ...tours, [id]: tours[id] === 'done' ? 'done' : outcome }
}
