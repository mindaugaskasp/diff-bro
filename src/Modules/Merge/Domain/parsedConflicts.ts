import { conflictAt } from './conflictAt'
import type { ConflictSegment, ParsedConflicts, Segment } from './ConflictSegment'
import { isConflictStart } from './isConflictStart'
import { rawLines } from './rawLines'
import { stableSegment } from './stableSegment'

interface Found {
  readonly start: number
  readonly end: number
  readonly conflict: ConflictSegment
}

// The next conflict at or after a line; 'unclosed' for one whose markers do
// not close, null when there is none.
function nextConflict(raw: readonly string[], from: number): Found | 'unclosed' | null {
  const start = raw.findIndex((line, index) => index >= from && isConflictStart(line))
  if (start === -1) return null
  const found = conflictAt(raw, start)
  return found ? { start, ...found } : 'unclosed'
}

// A conflicted file as stable text with regions between. Null when its
// markers do not close. An empty run before the first conflict, or between
// two, is no segment: a file that opens on a conflict has nothing above it.
export function parsedConflicts(text: string | null | undefined): ParsedConflicts | null {
  const raw = rawLines(text)
  const segments: Segment[] = []
  let from = 0
  for (let found = nextConflict(raw, from); found !== null; found = nextConflict(raw, from)) {
    if (found === 'unclosed') return null
    if (found.start > from) segments.push(stableSegment(raw.slice(from, found.start)))
    segments.push(found.conflict)
    from = found.end + 1
  }
  return { segments: from < raw.length ? [...segments, stableSegment(raw.slice(from))] : segments }
}
