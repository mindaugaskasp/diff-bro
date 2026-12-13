import type { ConflictEntry } from './ConflictEntry'
import { entryOf } from './entryOf'
import type { WorkingCopy } from './WorkingCopy'

export interface Conflicted {
  readonly paths: readonly string[]
  readonly copyOf: (rel: string) => WorkingCopy
  // What was already answered in this walk.
  readonly resolved?: ReadonlySet<string> | undefined
}

// The list, in git's own order.
export function conflictEntries({ paths, copyOf, resolved }: Conflicted): ConflictEntry[] {
  return paths.flatMap((rel) => {
    const entry = entryOf(rel, copyOf(rel))
    if (entry === null) return []
    return resolved?.has(rel) ? [{ ...entry, tally: 0, state: 'done' as const }] : [entry]
  })
}
