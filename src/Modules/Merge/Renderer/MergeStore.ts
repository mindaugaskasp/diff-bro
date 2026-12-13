import type { StoreDefinition } from 'pinia'
import type { MergeClient } from '../Contract/MergeClient'
import type { Region } from '../Domain/Region/Region'
import type { Span } from '../Domain/Pane/Span'

// What main delivers for a merge: the conflicted text, and the sides, the
// names and the place in the walk when git has them.
export interface MergeShown {
  readonly content: string
  readonly fileName?: string | undefined
  readonly position?: number | undefined
  readonly total?: number | undefined
  readonly ours?: string | undefined
  readonly theirs?: string | undefined
  readonly ['base']?: string | null | undefined
  readonly oursName?: string | undefined
  readonly theirsName?: string | undefined
}

export interface MergeState {
  isOpen: boolean
  fileName: string
  position: number
  total: number
  // The branches the two sides come from; empty when git cannot name them.
  oursName: string
  theirsName: string
  // The editable middle pane, free of markers from the moment it opens.
  merged: string
  // Where each region opens: the panes anchor their decorations here.
  regionSpans: Span[]
  ours: string
  theirs: string
  ancestor: string | null
  regions: Region[]
  error: '' | 'unreadable' | 'write-failed'
  hasMixedEndings: boolean
  isSaved: boolean
  // The region the reader is on.
  at: number
}

export interface MergeActions {
  begin: (shown: MergeShown) => void
  markResolved: (index: number) => void
  step: (delta: number) => void
  setMerged: (text: string) => void
  remaining: () => number
  canSave: () => boolean
  // Worth showing only when there is a walk to be part of.
  isWalkShown: () => boolean
  // Writes the result; whether it was written is the state's to say.
  save: () => Promise<void>
  // Declining tells main, or the launcher waits on a decision that is not
  // coming.
  close: () => Promise<void>
  // The file was answered from its row in the list: main already wrote it.
  dismiss: () => void
}

export interface MergeStorePorts {
  readonly client: Pick<MergeClient, 'saveMerge' | 'cancelMerge'>
}

type NoGetters = Record<string, never>

export type MergeSelf = MergeState & MergeActions
export type MergeStoreDefinition = StoreDefinition<'merge', MergeState, NoGetters, MergeActions>
export type MergeStore = ReturnType<MergeStoreDefinition>
