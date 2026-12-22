import { onboardingOf } from './onboardingOf'
import type { OnboardingState } from './OnboardingState'
import { tipsOf } from '../Tip/tipsOf'
import type { Library } from './Library'

type Progress = OnboardingState & { ['current']: boolean }

// The progress a profile starts the launch with; the tips of a fresh
// install count from the day given.
export function progressOf(...[stored, library, today]: [unknown, Library, string]): Progress {
  const state = onboardingOf(stored, library)
  const held: unknown =
    state.current && typeof stored === 'object' && stored !== null
      ? Reflect.get(stored, 'tips')
      : null
  const isFresh = state.offer && !state.current
  return { ...state, tips: tipsOf(held, isFresh ? today : null) }
}
