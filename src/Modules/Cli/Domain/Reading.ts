import type { Revision } from './Command'
import type { Translate } from './Translate'

// What reading a launch needs from outside it.
export interface Reading {
  // A path as the shell that asked meant it.
  readonly resolve: (path: string) => string
  // The revision:path pair a word names, or null for an ordinary path.
  readonly splitRevision: (word: string) => Revision | null
  readonly translate: Translate
}
