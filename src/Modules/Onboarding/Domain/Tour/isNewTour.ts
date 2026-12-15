import { compareVersions } from '../Release/compareVersions'
import type { OnboardingState } from '../Progress/OnboardingState'
import type { Tour } from './Tour'
import { tourStatus } from './tourStatus'

// A release tour installed, never run and not known.
export function isNewTour(
  ...[state, tour, appVersion]: [Pick<OnboardingState, 'tours' | 'known'>, Tour, string]
): boolean {
  return (
    tour.release === true &&
    compareVersions(tour.introducedIn, appVersion) <= 0 &&
    tourStatus(state.tours, tour.id) === 'never' &&
    !state.known.includes(tour.id)
  )
}
