import type { RegexMatch } from './RegexMatch'
import type { Segment } from './Segment'

export interface RegexWalk {
  readonly matches: readonly RegexMatch[]
  // The subject, split into matched and unmatched runs.
  readonly segments: readonly Segment[]
}
