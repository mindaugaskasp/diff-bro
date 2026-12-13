import type { ConflictEntry } from './ConflictEntry'
import { conflictTally } from './conflictTally'
import { isBinary } from './isBinary'
import { isRepoRelative } from './isRepoRelative'
import { MAX_MERGE_BYTES } from './maxMergeBytes'
import { singleByteText } from './singleByteText'
import type { WorkingCopy } from './WorkingCopy'

function tallyOf({ size, bytes }: WorkingCopy): number {
  if (bytes === null || (size ?? bytes.byteLength) > MAX_MERGE_BYTES) return 0
  return isBinary(bytes) ? 0 : conflictTally(singleByteText(bytes))
}

// One row. A file that cannot be opened as text (binary, past the ceiling,
// unreadable, or with no markers left) is still a row, or the list would
// disagree with what git calls unmerged. It is blocked: answerable whole from
// the index, never opened.
export function entryOf(rel: unknown, copy: WorkingCopy): ConflictEntry | null {
  if (!isRepoRelative(rel)) return null
  const slash = rel.lastIndexOf('/')
  const tally = tallyOf(copy)
  const place = { rel, name: rel.slice(slash + 1), dir: rel.slice(0, Math.max(0, slash)) }
  return { ...place, tally, state: tally > 0 ? 'open' : 'blocked' }
}
