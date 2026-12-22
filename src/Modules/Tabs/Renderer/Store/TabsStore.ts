import type { StoreDefinition } from 'pinia'
import type { DiffTab } from '../../Domain/Tab/DiffTab'
import type { TabSnapshot } from '../../Domain/Tab/TabSnapshot'
import type { LiveDocument } from '../../Domain/Session/LiveDocument'
import type { CloseActions } from './CloseActions'
import type { OpenActions } from './OpenActions'
import type { SessionActions } from './SessionActions'
import type { SwitchActions } from './SwitchActions'
import type { OpenOptions } from './OpenOptions'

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

export interface MarkActions {
  markActiveTransient: (isTransient: boolean) => void
  markActiveOpenWith: (isOpenWith: boolean) => void
  unlinkActiveEntry: () => void
  // Its saved comparison is gone: the tab is unsaved again.
  forgetEntry: (entryId: string) => void
}

type TabsActions = SwitchActions & OpenActions & CloseActions & MarkActions & SessionActions

export type TabsGetters = {
  [Reader in keyof TabsReaders]: (state: TabsState) => TabsReaders[Reader]
}

export type TabsSelf = TabsState & TabsReaders & TabsActions
export type TabsStoreDefinition = StoreDefinition<'tabs', TabsState, TabsGetters, TabsActions>
export type TabsStore = ReturnType<TabsStoreDefinition>
