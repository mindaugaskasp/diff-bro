import { hasMixedEndings } from '../Domain/ConflictText/hasMixedEndings'
import { openingSpans } from '../Domain/ConflictText/openingSpans'
import { parsedConflicts } from '../Domain/ConflictText/parsedConflicts'
import { sidesFromConflicts } from '../Domain/ConflictText/sidesFromConflicts'
import { withoutProseConflicts } from '../Domain/ConflictText/withoutProseConflicts'
import type { MergeShown } from './MergeStore'
import type { MergeState } from './MergeState'

type Opened = Omit<MergeState, 'isOpen' | 'isSaved' | 'at'>

// Defaulted, so a merge of one file needs no case of its own.
function walkOf(
  shown: MergeShown
): Pick<Opened, 'fileName' | 'position' | 'total'> & Pick<Opened, 'oursName' | 'theirsName'> {
  const { fileName = '', position = 1, total = 1, oursName = '', theirsName = '' } = shown
  return { fileName, position, total, oursName, theirsName }
}

// The three texts: the sides git gave, or those rebuilt from the markers, and
// the result that starts as our side.
function textsOf(
  shown: MergeShown,
  parsed: ReturnType<typeof parsedConflicts>
): Pick<Opened, 'merged' | 'ours' | 'theirs' | 'ancestor'> {
  const rebuilt = sidesFromConflicts(parsed)
  return {
    merged: parsed ? rebuilt.ours : shown.content,
    ours: shown.ours ?? rebuilt.ours,
    theirs: shown.theirs ?? rebuilt.theirs,
    ancestor: shown.base ?? null
  }
}

// A merge as it opens. Our side stands in each conflicted place, so the file
// is valid from the start. The index has the last word on which marker
// blocks git wrote: a document about conflicts carries its own.
export function openedMerge(shown: MergeShown): Opened {
  const read = parsedConflicts(shown.content)
  const parsed = withoutProseConflicts(read, shown.content, shown)
  const conflicts = (parsed?.segments ?? []).filter((segment) => segment.kind === 'conflict')
  return {
    ...walkOf(shown),
    ...textsOf(shown, parsed),
    error: read ? '' : 'unreadable',
    regions: conflicts.map(({ ours, theirs }) => ({ ours, theirs, isResolved: false })),
    regionSpans: openingSpans(parsed),
    hasMixedEndings: hasMixedEndings(shown.content)
  }
}
