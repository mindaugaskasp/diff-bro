import type { LoadedSide } from '../ComparisonStore/LoadedSide'

export interface Moved {
  readonly name: string
  // The file changed, and the app's own copy was kept.
  readonly isHeld: boolean
  // What the slot holds from now on, where it was reloaded.
  readonly next?: LoadedSide
}
