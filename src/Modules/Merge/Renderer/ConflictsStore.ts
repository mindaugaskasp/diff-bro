import type { StoreDefinition } from 'pinia'
import type { z } from '../../../Shared/Kernel/z'
import type { ConflictRowSchema } from '../Contract/ConflictRowSchema'
import type { MergeClient } from '../Contract/MergeClient'
import type { OpenedConflictSchema } from '../Contract/OpenedConflictSchema'

// A row as a window lists it: no path. It is acted on by its index.
export type Row = z.infer<typeof ConflictRowSchema>
export type OpenedRow = z.infer<typeof OpenedConflictSchema>

export interface ConflictsState {
  rows: Row[]
  // The row the reader is on.
  at: number
  // The dialog itself. Closing it never ends the merge.
  isOpen: boolean
  // A mergetool run is under way, so the way back in is offered.
  isLive: boolean
  // The reader put the list away: git launches once a file, and the next
  // launch must not push it back.
  isDismissed: boolean
  isBusy: boolean
  // The row last answered whole was the one the view has open, which main
  // has just released: the view must go.
  isViewFileAnswered: boolean
  error: '' | 'gone' | 'take-failed' | 'blocked'
}

export interface ConflictsActions {
  begin: (shown: unknown) => void
  select: (index: number) => void
  // Offers the list unless the reader already put it away.
  reveal: () => void
  // Asked for by name, so it comes back whatever was dismissed.
  show: () => void
  hide: () => void
  dismiss: () => void
  // The walk is over: the way back in goes, and main drops its list, which
  // is what closes the write channels.
  end: () => Promise<void>
  refresh: () => Promise<void>
  // Answers a whole file from the index, without opening it.
  take: (index: number, side: string) => Promise<void>
  // What main shows for a row, or null when it cannot be read as text.
  openRow: (index: number) => Promise<OpenedRow | null>
  markDone: (index: number) => void
  remaining: () => number
  doneCount: () => number
  // One file is no list, and a dialog to choose from it is in the way.
  isWalk: () => boolean
  current: () => Row | null
}

export interface ConflictsStorePorts {
  readonly client: Pick<MergeClient, 'conflictRows' | 'takeConflictSide' | 'openConflict'> &
    Pick<MergeClient, 'endMergeWalk'>
}

type NoGetters = Record<string, never>

export type ConflictsSelf = ConflictsState & ConflictsActions
export type ConflictsStoreDefinition = StoreDefinition<
  'conflicts',
  ConflictsState,
  NoGetters,
  ConflictsActions
>
export type ConflictsStore = ReturnType<ConflictsStoreDefinition>
