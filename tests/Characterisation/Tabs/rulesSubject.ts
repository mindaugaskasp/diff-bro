// The one file that knows where the rules of the open tabs live: what a
// tab is called and costs, which tab is shown when one closes, what its
// menu offers, what a mounted tab says it holds, and what of the open
// tabs is kept between launches. The suites beside it are frozen through
// the conversion; only these bindings move.
import * as own from '../../../src/Modules/Tabs/renderer'
import { t } from '../../../src/Shared/Ui/Locale/t'

type Fields = Readonly<Record<string, unknown>>

type Loose = (...given: readonly unknown[]) => unknown

// The module's own, called with what a frozen case hands in: tabs half
// made, lists that are none, and names that are no text.
const run = (typed: unknown, ...given: readonly unknown[]): never =>
  (typed as Loose)(...given) as never

// A comparison as a tab holds it: its fields, loosely.
export type Snapshot = Record<string, unknown>

export interface Tab {
  id: string
  title: string
  customTitle?: string
  entryId?: string | null
  snapshot: Snapshot
  ['diffSaved']: boolean
  ['transient']?: boolean
  kind?: string
  snippet?: { id: string | null; initial: unknown }
}

// ── what a tab is ────────────────────────────────────────────────────────────

export const MAX_TABS: number = own.MAX_TABS
export const MAX_LIVE_CHARS: number = own.MAX_LIVE_CHARS
export const MAX_TAB_NAME: number = own.MAX_TAB_NAME
export const UNTITLED: string = own.UNTITLED
export const OPEN_DEFAULTS = own.OPEN_DEFAULTS as Fields

export const blankSnapshot = (view?: object): Snapshot =>
  view ? run(own.blankSnapshot, view) : run(own.blankSnapshot)

// The first line of a text that says something, cut short.
export const firstLineOf = (text: unknown): string => run(own.firstLineOf, text)
export const tabTitle = (snapshot: unknown): string => run(own.tabTitle, snapshot)

export const createTab = (snapshot?: object, given?: object): Tab =>
  snapshot ? run(own.createTab, snapshot, given ?? {}) : run(own.createTab)

export const createSnippetTab = (given: {
  snippetId: string | null
  title?: string
  initial?: unknown
}): Tab => run(own.createSnippetTab, given)

export const isSnippetTab = (tab: unknown): boolean => run(own.isSnippetTab, tab)
export const tabForSnippet = (tabs: unknown, snippetId: unknown): Tab | undefined =>
  run(own.tabForSnippet, tabs, snippetId)
export const tabForEntry = (tabs: unknown, entryId: unknown): Tab | undefined =>
  run(own.tabForEntry, tabs, entryId)

// A name a reader typed, tidied and cut to length.
export const cleanTabName = (name: unknown): string => run(own.cleanTabName, name)
export const tabNameFor = (tab: object, name: unknown): string => run(own.tabNameFor, tab, name)
export const tabLabel = (tab: unknown): string => run(own.tabLabel, tab)

// The tab a comparison handed over by git may take when none is free.
export const recyclableTab = (tabs: unknown, activeId: string): Tab | null =>
  run(own.recyclableTab, tabs, activeId)
export const adjacentTabId = (tabs: unknown, activeId: string, delta: number): string | null =>
  run(own.adjacentTabId, tabs, activeId, delta)
export const nextActiveId = (tabs: unknown, closingId: string, activeId: string): string | null =>
  run(own.nextActiveId, tabs, closingId, activeId)
export const nextActiveIdAfterClosing = (
  tabs: unknown,
  closingIds: unknown,
  activeId: string
): string | null => run(own.nextActiveIdAfterClosing, tabs, closingIds, activeId)

export const isBlank = (tab: unknown): boolean => run(own.isBlank, tab)
// Whether a comparison holds a file or text on either side, in any mode.
export const hasContent = (snapshot: unknown): boolean => run(own.hasContent, snapshot)
export const isHalfLoaded = (tab: unknown): boolean => run(own.isHalfLoaded, tab)
export const withoutSides = (snapshot: Snapshot): Snapshot => run(own.withoutSides, snapshot)

// The tabs the strip draws; the live document answers for the active one.
export const stripTabs = (
  tabs: unknown,
  live?: { activeId: string; hasContent: boolean }
): Tab[] => (live ? run(own.stripTabs, tabs, live) : run(own.stripTabs, tabs))

// ── what the tabs cost ───────────────────────────────────────────────────────

export const tabCost = (tab: unknown): number => run(own.tabCost, tab)
export const tabsCost = (tabs: unknown): number => run(own.tabsCost, tabs)
export const canAddTab = (tabs: unknown): boolean => run(own.canAddTab, tabs)

// ── what the app says ────────────────────────────────────────────────────────

export const closePromptKeys = (risky: readonly object[]): { titleKey: string; bodyKey: string } =>
  run(own.closePromptKeys, risky)

// Why no more tabs can be opened, in words.
export const tabsFullText = (tabs: unknown): string => run(own.tabsFullText, tabs)
// What is said of comparisons too large to come back at the next launch.
export const droppedTabsText = (count: number): string => run(own.droppedTabsText, count)

export const isOverflowing = (strip: unknown): boolean => run(own.isOverflowing, strip)

// ── the menu of a tab ────────────────────────────────────────────────────────

export const TAB_MENU_ACTIONS = own.TAB_MENU_ACTIONS as readonly string[]

export interface MenuItem {
  readonly action?: string
  readonly label?: string
  readonly isEnabled?: boolean
  readonly isSeparator?: boolean
}

const entryOf = (entry: own.TabMenuItem): MenuItem =>
  entry.isSeparator === true
    ? { isSeparator: true }
    : ({
        action: entry.action,
        label: t(entry.labelKey ?? ''),
        isEnabled: entry.isEnabled
      } as MenuItem)

export const tabMenuItems = (tabs: unknown, anchorId: string): MenuItem[] =>
  (run(own.tabMenuItems, tabs, anchorId) as own.TabMenuItem[]).map(entryOf)

// The tabs an action would close, in the strip's order.
export const tabsClosedBy = (tabs: unknown, anchorId: string, action: string): { id: string }[] =>
  run(own.tabsClosedBy, tabs, anchorId, action)

// The next item the arrow keys may land on; -1 where none can be chosen.
export const nextEnabledIndex = (
  items: readonly MenuItem[] | null,
  from: number,
  delta: number
): number => run(own.nextEnabledIndex, items, from, delta)

// ── what a mounted tab says it holds ─────────────────────────────────────────

export interface TabContent {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly isSecret: boolean
  readonly snippetId: string | null
}

export const registerTabContent = (
  tabId: string,
  read: () => TabContent,
  write?: (text: string) => void
): void => {
  own.tabContents.register(tabId, read, write)
}

export const unregisterTabContent = (tabId: string): void => {
  own.tabContents.unregister(tabId)
}

export const tabContent = (tabId: string): TabContent | null => own.tabContents.of(tabId)

// Whether a tab that takes text is mounted under an id.
export const hasTabWriter = (tabId: string): boolean => own.tabContents.hasWriter(tabId)

// Replaces what a tab shows, where it takes text.
export const fillTabContent = (tabId: string, text: string): void => {
  own.tabContents.fill(tabId, text)
}

// The side of a comparison an open snippet tab becomes; null for one that
// is gone or hidden.
export const tabSnippetSource = (tabId: string): object | null =>
  own.tabContents.snippetSource(tabId)

// ── what is kept between launches ────────────────────────────────────────────

export const SESSION_VERSION: number = own.SESSION_VERSION
export const MAX_SESSION_BYTES: number = own.MAX_SESSION_BYTES
export const MAX_TAB_BYTES: number = own.MAX_TAB_BYTES
export const EMPTY_ENVELOPE: string = own.EMPTY_ENVELOPE
export const SESSION_AAD: string = own.SESSION_AAD

// A tab as the session file holds it, under the file's own names.
export type StoredTab = Record<string, unknown> & { snapshot?: Snapshot }

export interface PackedSession {
  version: number
  tabs: StoredTab[]
  ['dropped']: number
}

export const snapshotOf = (raw: unknown): Snapshot | null => run(own.snapshotOf, raw)

export const packSession = (
  tabs: unknown,
  activeId: string | null,
  live?: { snapshot: Snapshot; ['diffSaved']: boolean }
): PackedSession | null =>
  live ? run(own.packSession, tabs, activeId, live) : run(own.packSession, tabs, activeId)

export const sessionOf = (text: unknown): { tabs: StoredTab[] } | null => run(own.sessionOf, text)

export const envelopeOf = (raw: unknown): { iv: string; ['data']: string } | null =>
  run(own.envelopeOf, raw)

// A stored tab as a live one.
export const tabFromStored = (stored: object): Tab => run(own.tabFromStored, stored)
