import { compareVersions } from '../Release/compareVersions'
import { installedReleases } from '../Release/installedReleases'
import { isNewTour } from './isNewTour'
import type { OnboardingState } from '../Progress/OnboardingState'
import type { Tour } from './Tour'
import { tourStatus } from './tourStatus'

export interface TourRow {
  readonly id: string
  readonly nameKey: string
  readonly summaryKey: string
  readonly hue: string
  readonly icon: string
  readonly steps: number
  readonly isDone: boolean
  readonly isNew: boolean
}

type State = Pick<OnboardingState, 'tours' | 'known'>

// The rows of the Tours page: the tours, then the releases installed by
// version, the newest first.
export function tourRows(...[state, registry, appVersion]: [State, readonly Tour[], string]): {
  tours: TourRow[]
  releases: { version: string; rows: TourRow[] }[]
} {
  const row = (tour: Tour): TourRow => ({
    id: tour.id,
    nameKey: tour.nameKey,
    summaryKey: tour.summaryKey,
    hue: tour.hue,
    icon: tour.icon,
    steps: tour.steps.length,
    isDone: tourStatus(state.tours, tour.id) === 'done',
    isNew: isNewTour(state, tour, appVersion)
  })
  const releases = installedReleases(registry, appVersion)
  const versions = [...new Set(releases.map((tour) => tour.introducedIn))]
    .toSorted(compareVersions)
    .toReversed()
  return {
    tours: registry.filter((tour) => tour.release !== true).map(row),
    releases: versions.map((version) => ({
      version,
      rows: releases.filter((tour) => tour.introducedIn === version).map(row)
    }))
  }
}
