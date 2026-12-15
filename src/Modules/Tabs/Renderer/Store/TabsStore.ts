import type { StoreDefinition } from 'pinia'
import type { DiffTab } from '../../Domain/Tab/DiffTab'
import type { LiveDocument } from '../../Domain/Session/packedTab'
import type { SnippetDraft } from '../../Domain/Tab/SnippetDraft'
import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'

export interface OpenOptions {
  readonly ['diffSaved']?: boolean
  readonly entryId?: string | null
  // A blank tab in front is filled rather than left behind.
  readonly ['reuseBlank']?: boolean
  readonly name?: string
  readonly ['transient']?: boolean
}

// A comparison waiting on leave to close the oldest tab.
export interface WaitingOpen {
  readonly id: string
  readonly snapshot: TabSnapshot
  readonly options: OpenOptions | undefined
}

export interface TabsState {
  tabs: DiffTab[]
  activeId: string | null
  // Tabs waiting on "discard this work?": closing is the one way pasted
  // text is lost.
  pendingClose: string[] | null
  pendingEvict: WaitingOpen | null
  // The stored session has been read, or found absent, and may be
  // written over.
  isSessionRead: boolean
  // How many comparisons the last write could not fit.
  sessionDropped: number
}

interface TabsReaders {
  activeTab: DiffTab | null
  canAdd: boolean
  // A free tab, or for a comparison of git's a throwaway one to take.
  canHost: (isTransient: boolean) => boolean
  // Shown from the first tab on: hidden at one, the + was out of reach.
  isVisible: boolean
  isUnsaved: (tab: DiffTab | null | undefined) => boolean
  // The comparison on screen, as the tab in front will hold it.
  liveDocument: LiveDocument
}

export interface SwitchActions {
  // The first tab is whatever the comparison already holds.
  init: () => void
  activate: (id: string) => void
  // To the next tab or the one before; it wraps at both ends.
  step: (delta: number) => void
  // An empty name returns the tab to naming itself.
  rename: (id: string, name: string) => void
  syncActiveTitle: () => void
}

export interface SnippetMeta {
  readonly title?: string
  readonly ['dirty']?: boolean
  readonly snippetId?: string | null
}

export interface OpenActions {
  // The id of the tab the comparison landed in; null where none could
  // be had.
  open: (snapshot?: TabSnapshot, options?: OpenOptions) => string | null
  newTab: (asked?: {
    readonly ['paste']?: boolean
    readonly ['transient']?: boolean
  }) => string | null
  newUntitledTab: () => string | null
  showStart: () => void
  openSnippet: (editing: SnippetDraft, name?: string) => string | null
  setSnippetMeta: (id: string, meta: SnippetMeta) => void
}

export interface CloseActions {
  close: (id: string) => void
  // In one pass: one at a time would draw the comparison once per tab.
  closeMany: (ids: readonly string[]) => void
  requestClose: (id: string) => void
  requestActiveClose: () => void
  // Asks once about whatever unsaved work the set holds.
  requestCloseMany: (ids: readonly string[]) => void
  requestMenuAction: (anchorId: string, action: string) => void
  confirmClose: () => void
  cancelClose: () => void
  confirmEvict: () => void
  cancelEvict: () => void
}

export interface MarkActions {
  markActiveTransient: (isTransient: boolean) => void
  markActiveOpenWith: (isOpenWith: boolean) => void
  unlinkActiveEntry: () => void
  // Its saved comparison is gone: the tab is unsaved again.
  forgetEntry: (entryId: string) => void
}

export interface SessionActions {
  saveSession: () => Promise<void>
  // How many tabs came back.
  restoreSession: () => Promise<number>
  // Switched off, what is stored already is forgotten.
  setRestoreSession: (isOn: boolean) => void
}

type TabsActions = SwitchActions & OpenActions & CloseActions & MarkActions & SessionActions

export type TabsGetters = {
  [Reader in keyof TabsReaders]: (state: TabsState) => TabsReaders[Reader]
}

export type TabsSelf = TabsState & TabsReaders & TabsActions
export type TabsStoreDefinition = StoreDefinition<'tabs', TabsState, TabsGetters, TabsActions>
export type TabsStore = ReturnType<TabsStoreDefinition>
