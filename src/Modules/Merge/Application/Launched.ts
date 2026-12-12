import type { ConflictRow } from './ConflictRow'
import type { Stages } from './Stages'

// What the window is shown for a launch. A name for the band, never a path:
// a window must not learn, or name, the file main is going to write.
export type MergeShown = {
  readonly name: 'merge'
  readonly fileName: string
  readonly content: string
  readonly conflicts: ConflictRow[]
  readonly at: number
  readonly position?: number
  readonly total?: number
} & Partial<Stages>

// What a launch came to: the window is shown a merge, the terminal is told
// why not by a catalogue key, or the launcher was released at once because
// the file was already answered.
export type Launched =
  | { readonly kind: 'shown'; readonly shown: MergeShown }
  | { readonly kind: 'refused'; readonly key: string }
  | { readonly kind: 'released' }
