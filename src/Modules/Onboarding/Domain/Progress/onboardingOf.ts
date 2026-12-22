import { isFreshProfile } from './isFreshProfile'
import type { OnboardingState, TourOutcome } from './OnboardingState'
import { SCHEMA } from './schema'
import type { Library } from './Library'

type Read = Omit<OnboardingState, 'tips'> & { ['current']: boolean }
type Fields = Readonly<Record<string, unknown>>

const isOutcome = (held: unknown): held is TourOutcome => held === 'done' || held === 'skipped'

const toursOf = (held: unknown): Record<string, TourOutcome> =>
  typeof held === 'object' && held !== null
    ? Object.fromEntries(
        Object.entries(held).filter((entry): entry is [string, TourOutcome] => isOutcome(entry[1]))
      )
    : {}

function current(held: Fields): Read {
  const version = held['version']
  const known = held['known']
  return {
    offerTours: held['offerTours'] !== false,
    tours: toursOf(held['tours']),
    offer: held['offer'] === true,
    version: typeof version === 'string' ? version : null,
    known: Array.isArray(known) ? known.filter((id): id is string => typeof id === 'string') : [],
    current: true
  }
}

// The progress a file holds, read back into range; a file of another
// schema starts afresh, the tour offered only to a fresh profile.
export function onboardingOf(stored: unknown, library: Library): Read {
  const held: Fields = typeof stored === 'object' && stored !== null ? { ...stored } : {}
  if (held['schema'] === SCHEMA) return current(held)
  return {
    offerTours: true,
    tours: {},
    offer: isFreshProfile(stored, library),
    version: null,
    known: [],
    current: false
  }
}
