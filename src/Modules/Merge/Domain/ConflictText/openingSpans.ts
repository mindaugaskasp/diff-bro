import type { ParsedConflicts } from './ConflictSegment'
import type { Span } from '../Pane/Span'

// Where each conflict sits in the text the view opens with: stable text, and
// our side in every conflicted place. A count of nothing where our side
// deleted the lines, which still needs somewhere to stand.
export function openingSpans(parsed: ParsedConflicts | null): Span[] {
  const spans: Span[] = []
  let line = 1
  for (const segment of parsed?.segments ?? []) {
    const count = segment.kind === 'stable' ? segment.lines.length : segment.ours.length
    if (segment.kind === 'conflict') spans.push({ line, count })
    line += count
  }
  return spans
}
