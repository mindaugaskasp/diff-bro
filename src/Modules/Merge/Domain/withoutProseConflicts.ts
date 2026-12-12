import type { ParsedConflicts, Segment } from './ConflictSegment'
import { rawLines } from './rawLines'
import { stableSegment } from './stableSegment'

interface Pristine {
  readonly ours?: string | null | undefined
  readonly theirs?: string | null | undefined
}

// Two stable runs either side of prose that was put back are one run.
function joinedSegments(segments: readonly Segment[], next: Segment): Segment[] {
  const last = segments.at(-1)
  if (next.kind !== 'stable' || last?.kind !== 'stable') return [...segments, next]
  return [...segments.slice(0, -1), stableSegment([...last.raw, ...next.raw])]
}

// The parse with marker-shaped prose put back as text. A document about
// merge conflicts holds marker lines the parser cannot tell from git's, and
// answering that "conflict" would drop half of it unseen. git never writes
// markers into the index, so a block one of the pristine sides already holds
// was in the file all along. With no sides nothing is put back: guessing
// would drop a real conflict.
export function withoutProseConflicts(
  ...[parsed, text, sides]: [ParsedConflicts | null, string | null | undefined, Pristine?]
): ParsedConflicts | null {
  const pristine = [sides?.ours, sides?.theirs].filter(
    (side) => typeof side === 'string' && side !== ''
  )
  if (!parsed || pristine.length === 0) return parsed
  const raw = rawLines(text)
  const asWritten = (segment: Segment): Segment => {
    if (segment.kind === 'stable') return segment
    const block = raw.slice(segment.startLine - 1, segment.endLine)
    const isProse = pristine.some((side) => side?.includes(block.join('')))
    return isProse ? stableSegment(block) : segment
  }
  return {
    segments: parsed.segments.reduce<Segment[]>(
      (kept, segment) => joinedSegments(kept, asWritten(segment)),
      []
    )
  }
}
