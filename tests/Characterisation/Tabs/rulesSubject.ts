// The one file that knows where the rules of the open tabs live: what a
// tab is called and costs, which tab is shown when one closes, what its
// menu offers, what a mounted tab says it holds, and what of the open
// tabs is kept between launches. The suites beside it are frozen through
// the conversion; only these bindings move.
import * as session from '../../../src/renderer/src/utils/session.js'
import { closePromptKeys as legacyPromptKeys } from '../../../src/renderer/src/utils/tabClosePrompt.js'
import * as content from '../../../src/renderer/src/utils/tabContent.js'
import * as menu from '../../../src/renderer/src/utils/tabMenu.js'
import * as notices from '../../../src/renderer/src/utils/tabNotices.js'
import * as rules from '../../../src/renderer/src/utils/tabs.js'
import { isOverflowing as legacyOverflowing } from '../../../src/renderer/src/utils/tabStrip.js'

type Loose = (...given: readonly unknown[]) => unknown
type Fields = Readonly<Record<string, unknown>>

const run = (legacy: unknown, ...given: readonly unknown[]): never =>
  (legacy as Loose)(...given) as never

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

export const MAX_TABS: number = rules.MAX_TABS
export const MAX_LIVE_CHARS: number = rules.MAX_LIVE_CHARS
export const MAX_TAB_NAME: number = rules.MAX_TAB_NAME
export const UNTITLED: string = rules.UNTITLED
export const OPEN_DEFAULTS = rules.OPEN_DEFAULTS as Fields

export const blankSnapshot = (view?: object): Snapshot =>
  view ? run(rules.blankSnapshot, view) : run(rules.blankSnapshot)

// The first line of a text that says something, cut short.
export const firstLineOf = (text: unknown): string => run(rules.firstLineOf, text)
export const tabTitle = (snapshot: unknown): string => run(rules.tabTitle, snapshot)

export const createTab = (snapshot?: object, given?: object): Tab =>
  snapshot ? run(rules.createTab, snapshot, given ?? {}) : run(rules.createTab)

export const createSnippetTab = (given: {
  snippetId: string | null
  title?: string
  initial?: unknown
}): Tab => run(rules.createSnippetTab, given)

export const isSnippetTab = (tab: unknown): boolean => run(rules.isSnippetTab, tab)
export const tabForSnippet = (tabs: unknown, snippetId: unknown): Tab | undefined =>
  run(rules.tabForSnippet, tabs, snippetId)
export const tabForEntry = (tabs: unknown, entryId: unknown): Tab | undefined =>
  run(rules.tabForEntry, tabs, entryId)

// A name a reader typed, tidied and cut to length.
export const cleanTabName = (name: unknown): string => run(rules.cleanTabName, name)
export const tabNameFor = (tab: object, name: unknown): string => run(rules.tabNameFor, tab, name)
export const tabLabel = (tab: unknown): string => run(rules.tabLabel, tab)

// The tab a comparison handed over by git may take when none is free.
export const recyclableTab = (tabs: unknown, activeId: string): Tab | null =>
  run(rules.recyclableTab, tabs, activeId)
export const adjacentTabId = (tabs: unknown, activeId: string, delta: number): string | null =>
  run(rules.adjacentTabId, tabs, activeId, delta)
export const nextActiveId = (tabs: unknown, closingId: string, activeId: string): string | null =>
  run(rules.nextActiveId, tabs, closingId, activeId)
export const nextActiveIdAfterClosing = (
  tabs: unknown,
  closingIds: unknown,
  activeId: string
): string | null => run(rules.nextActiveIdAfterClosing, tabs, closingIds, activeId)

export const isBlank = (tab: unknown): boolean => run(rules.isBlank, tab)
// Whether a comparison holds a file or text on either side, in any mode.
export const hasContent = (snapshot: unknown): boolean => run(rules.holdsContent, snapshot)
export const isHalfLoaded = (tab: unknown): boolean => run(rules.isHalfLoaded, tab)
export const withoutSides = (snapshot: Snapshot): Snapshot => run(rules.withoutSides, snapshot)

// The tabs the strip draws; the live document answers for the active one.
export const stripTabs = (
  tabs: unknown,
  live?: { activeId: string; hasContent: boolean }
): Tab[] => (live ? run(rules.stripTabs, tabs, live) : run(rules.stripTabs, tabs))

// ── what the tabs cost ───────────────────────────────────────────────────────

export const tabCost = (tab: unknown): number => run(rules.tabCost, tab)
export const tabsCost = (tabs: unknown): number => run(rules.tabsCost, tabs)
export const canAddTab = (tabs: unknown): boolean => run(rules.canAddTab, tabs)

// ── what the app says ────────────────────────────────────────────────────────

export const closePromptKeys = (risky: readonly object[]): { titleKey: string; bodyKey: string } =>
  run(legacyPromptKeys, risky)

// Why no more tabs can be opened, in words.
export const tabsFullText = (tabs: unknown): string => run(notices.tabsFullNotice, tabs)
// What is said of comparisons too large to come back at the next launch.
export const droppedTabsText = (count: number): string => run(notices.droppedTabsNotice, count)

export const isOverflowing = (strip: unknown): boolean => run(legacyOverflowing, strip)

// ── the menu of a tab ────────────────────────────────────────────────────────

export const TAB_MENU_ACTIONS = menu.TAB_MENU_ACTIONS as readonly string[]

export interface MenuItem {
  readonly action?: string
  readonly label?: string
  readonly isEnabled?: boolean
  readonly isSeparator?: boolean
}

const entryOf = (entry: Fields): MenuItem =>
  entry['sep'] === true
    ? { isSeparator: true }
    : ({ action: entry['action'], label: entry['label'], isEnabled: entry['enabled'] } as MenuItem)

const legacyEntry = (entry: MenuItem): Fields =>
  entry.isSeparator === true ? { sep: true } : { action: entry.action, enabled: entry.isEnabled }

export const tabMenuItems = (tabs: unknown, anchorId: string): MenuItem[] =>
  (run(menu.tabMenuItems, tabs, anchorId) as Fields[]).map(entryOf)

// The tabs an action would close, in the strip's order.
export const tabsClosedBy = (tabs: unknown, anchorId: string, action: string): { id: string }[] =>
  run(menu.tabsClosedBy, tabs, anchorId, action)

// The next item the arrow keys may land on; -1 where none can be chosen.
export const nextEnabledIndex = (
  items: readonly MenuItem[] | null,
  from: number,
  delta: number
): number => run(menu.nextEnabledIndex, items?.map(legacyEntry), from, delta)

// ── what a mounted tab says it holds ─────────────────────────────────────────

export interface TabContent {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly isSecret: boolean
  readonly snippetId: string | null
}

const writers = new Set<string>()

export function registerTabContent(
  tabId: string,
  read: () => TabContent,
  write?: (text: string) => void
): void {
  const legacyRead = (): Fields => {
    const { isSecret, ...shown } = read()
    return { ...shown, secret: isSecret }
  }
  if (write) writers.add(tabId)
  else writers.delete(tabId)
  run(content.registerTabContent, tabId, legacyRead, write)
}

export const unregisterTabContent = (tabId: string): void => {
  writers.delete(tabId)
  run(content.unregisterTabContent, tabId)
}

export function tabContent(tabId: string): TabContent | null {
  const shown = run(content.tabContent, tabId) as Fields | null
  if (!shown) return null
  const { ['secret']: isSecret, ...kept } = shown
  return { ...kept, isSecret } as TabContent
}

// Whether a tab that takes text is mounted under an id.
export const hasTabWriter = (tabId: string): boolean => writers.has(tabId)

// Replaces what a tab shows, where it takes text.
export const fillTabContent = (tabId: string, text: string): void => {
  run(content.writeTabContent, tabId, text)
}

// The side of a comparison an open snippet tab becomes; null for one that
// is gone or hidden.
export const tabSnippetSource = (tabId: string): Fields | null =>
  run(content.tabSnippetSource, tabId)

// ── what is kept between launches ────────────────────────────────────────────

export const SESSION_VERSION: number = session.SESSION_VERSION
export const MAX_SESSION_BYTES: number = session.MAX_SESSION_BYTES
export const MAX_TAB_BYTES: number = session.MAX_TAB_BYTES
export const EMPTY_ENVELOPE: string = session.EMPTY_ENVELOPE
export const SESSION_AAD: string = session.SESSION_AAD

// A tab as the session file holds it, under the file's own names.
export type StoredTab = Record<string, unknown> & { snapshot?: Snapshot }

export interface PackedSession {
  version: number
  tabs: StoredTab[]
  ['dropped']: number
}

export const snapshotOf = (raw: unknown): Snapshot | null => run(session.readSnapshot, raw)

export const packSession = (
  tabs: unknown,
  activeId: string | null,
  live?: { snapshot: Snapshot; ['diffSaved']: boolean }
): PackedSession | null =>
  live ? run(session.packSession, tabs, activeId, live) : run(session.packSession, tabs, activeId)

export const sessionOf = (text: unknown): { tabs: StoredTab[] } | null =>
  run(session.readSession, text)

export const envelopeOf = (raw: unknown): { iv: string; ['data']: string } | null =>
  run(session.readEnvelope, raw)

// A stored tab as a live one.
export const tabFromStored = (stored: object): Tab => run(session.tabFromStored, stored)
