import { installedReleases } from './installedReleases'
import type { OnboardingState } from '../Progress/OnboardingState'
import type { Tour } from '../Tour/Tour'

type Settled = Pick<OnboardingState, 'version' | 'known'>

// A profile with no version yet knows every release tour so far; with
// the offer switched off, the version moves on.
export function settledReleases(
  ...[state, registry, appVersion]: [
    Pick<OnboardingState, 'version' | 'known' | 'offerTours'>,
    readonly Tour[],
    string
  ]
): Settled {
  if (state.version === null) {
    const ids = installedReleases(registry, appVersion).map((tour) => tour.id)
    return { version: appVersion, known: [...new Set([...state.known, ...ids])] }
  }
  return { version: state.offerTours ? state.version : appVersion, known: state.known }
}
