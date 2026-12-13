import type { Span } from '../Domain/Pane/Span'
import type { MergeEditor } from './MergeEditor'
import type { MergeStore } from './MergeStore'

export type Side = 'ours' | 'merged' | 'theirs'

// The three panes while a merge is open: their editors, the decorations each
// holds, where the regions sit in the two sides, and how each region read
// when it was last settled.
export interface Panes {
  readonly merge: MergeStore
  readonly editors: Record<Side, MergeEditor | null>
  readonly ids: Record<Side, string[]>
  readonly spans: Record<'ours' | 'theirs', (Span | null)[]>
  readonly settled: string[]
  // One pane scrolled and the others are following: stops the echo.
  isSyncing: boolean
}
