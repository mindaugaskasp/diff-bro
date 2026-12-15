import type { DigestSide } from '../LineIndex/DigestSide'
import type { LineMatcher } from './lineMatcher'

// Both sides and the question that compares a line of each.
export interface Sides {
  readonly left: DigestSide
  readonly right: DigestSide
  readonly isSame: LineMatcher
}
