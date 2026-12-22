import type { Lock } from '../../Domain/Lockfile/Lock'
import type { StructureDiff } from '../../Domain/Structure/StructureDiff'
import type { LoadedSide } from './LoadedSide'

// The comparisons of two sides as what they are, bound to the app's
// parsers.
export interface SemanticPort {
  structuredFormat: (left: LoadedSide, right: LoadedSide) => string | null
  structureDiff: (...asked: [LoadedSide, LoadedSide, string | null]) => StructureDiff | null
  lockPair: (
    left: LoadedSide | null,
    right: LoadedSide | null
  ) => { left: Lock; right: Lock } | null
  delimiter: (left: LoadedSide, right: LoadedSide) => string | null
  // A side of delimited text as the sheets of a grid.
  gridOf: (file: LoadedSide | null, delimiter: string) => unknown[]
  detectLanguage: (text: string) => string
}
