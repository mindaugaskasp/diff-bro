import { MAX_SNIPPET_HISTORY } from './maxSnippetHistory'
import type { Version } from './Version'

interface Superseded {
  readonly updatedAt: number
  readonly iv: string
  readonly ['data']: string
  readonly history?: readonly Version[]
}

// The history once the entry's current box is put on the end of it, stamped
// with when that content was written and not when it was superseded. The
// oldest versions fall off the front at the cap.
export function historyWith(entry: Superseded): Version[] {
  const current = { savedAt: entry.updatedAt, iv: entry.iv, ['data']: entry.data }
  return [...(entry.history ?? []), current].slice(-MAX_SNIPPET_HISTORY)
}
