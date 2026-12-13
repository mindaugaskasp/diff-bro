import type { StableSegment } from './ConflictSegment'
import { withoutEnding } from './withoutEnding'

export function stableSegment(raw: readonly string[]): StableSegment {
  return { kind: 'stable', raw, lines: raw.map(withoutEnding) }
}
