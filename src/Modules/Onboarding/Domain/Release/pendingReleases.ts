import { compareVersions } from './compareVersions'
import { installedReleases } from './installedReleases'
import type { OnboardingState } from '../Progress/OnboardingState'
import type { Tour } from '../Tour/Tour'
import { tourStatus } from '../Tour/tourStatus'

type State = Pick<OnboardingState, 'offerTours' | 'version' | 'tours' | 'known'>

// The release tours shipped since the version tours were last offered
// at, never run and not known.
export function pendingReleases(
  ...[state, registry, appVersion]: [State, readonly Tour[], string]
): string[] {
  const { version } = state
  if (!state.offerTours || version === null) return []
  return installedReleases(registry, appVersion)
    .filter((tour) => compareVersions(tour.introducedIn, version) > 0)
    .filter(
      (tour) => tourStatus(state.tours, tour.id) === 'never' && !state.known.includes(tour.id)
    )
    .map((tour) => tour.id)
}
