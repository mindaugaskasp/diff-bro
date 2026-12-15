import { compareVersions } from './compareVersions'
import type { Tour } from '../Tour/Tour'

// The release tours this build has.
export function installedReleases(registry: readonly Tour[], appVersion: string): Tour[] {
  return registry.filter(
    (tour) => tour.release === true && compareVersions(tour.introducedIn, appVersion) <= 0
  )
}
