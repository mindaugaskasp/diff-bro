import { CONFLICT_MARKERS } from './conflictMarkers'
import { withoutEnding } from './withoutEnding'

export function isConflictStart(raw: string): boolean {
  return CONFLICT_MARKERS.opens.test(withoutEnding(raw))
}
