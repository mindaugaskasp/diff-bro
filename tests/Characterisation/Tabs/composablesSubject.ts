// The one file that knows where the composables of the tab strip live:
// its menu, what of it is off screen, the place a tab is put back to,
// the writing of the session as work goes on, the notice of a newer
// build, and a snippet document's ways in and out of editing. The suite
// beside it is frozen through the conversion; only these bindings move.
import type { Ref } from 'vue'
import { useDiffStore } from '../../../src/App/Renderer/useDiffStore'
import { useTabsStore } from '../../../src/App/Renderer/useTabsStore'
import { TAB_DRAG_TYPE } from '../../../src/Modules/Snippets/renderer'
import {
  listenForAppUpdate,
  useAppUpdated
} from '../../../src/renderer/src/composables/useAppUpdated.js'
import { useInlineEdit } from '../../../src/renderer/src/composables/useInlineEdit.js'
import { useSessionPersistence } from '../../../src/renderer/src/composables/useSessionPersistence.js'
import {
  AUTOSAVE_MS as LEGACY_AUTOSAVE_MS,
  useSnippetAutosave
} from '../../../src/renderer/src/composables/useSnippetAutosave.js'
import { startTabDrag as legacyDrag } from '../../../src/renderer/src/composables/useTabContent.js'
import { useTabContextMenu } from '../../../src/renderer/src/composables/useTabContextMenu.js'
import { useTabOverflow } from '../../../src/renderer/src/composables/useTabOverflow.js'
import { useTabScroll } from '../../../src/renderer/src/composables/useTabScroll.js'

export { useDiffStore, useTabsStore }
export const DRAG_TYPE: string = TAB_DRAG_TYPE
export const AUTOSAVE_MS: number = LEGACY_AUTOSAVE_MS

// ── a snippet document's ways in and out of editing ──────────────────────────

export interface EditState {
  editMode: Ref<boolean>
  isDirty: Ref<boolean>
  ['masked']: Ref<boolean>
  isNew: Ref<boolean>
}

export interface KeyPress {
  key: string
  target: unknown
  currentTarget?: unknown
  ['defaultPrevented']?: boolean
}

export const inlineEdit = (
  state: EditState
): { onContentPointerDown: () => void; onKeydown: (pressed: KeyPress) => void } =>
  useInlineEdit(state)

export const autosave = (watched: {
  isNew: Ref<boolean>
  isDirty: Ref<boolean>
  editMode: Ref<boolean>
  canSave: Ref<boolean>
  save: () => void
}): void => {
  useSnippetAutosave(watched)
}

// ── the strip ────────────────────────────────────────────────────────────────

export const tabOverflow = (
  track: Ref<HTMLElement | null>,
  activeKey: () => string
): { isOverflowing: Ref<boolean>; measure: () => void; revealActive: () => void } => {
  const legacy = useTabOverflow(track, activeKey) as unknown as {
    overflowing: Ref<boolean>
    measure: () => void
    revealActive: () => void
  }
  return {
    isOverflowing: legacy.overflowing,
    measure: legacy.measure,
    revealActive: legacy.revealActive
  }
}

export interface MenuItem {
  action?: string
  labelKey?: string
  isEnabled?: boolean
  isSeparator?: boolean
}

export interface TabMenu {
  anchorId: Ref<string | null>
  at: Ref<{ x: number; y: number }>
  cursor: Ref<number>
  items: Ref<MenuItem[]>
  isOpen: Ref<boolean>
  show: (id: string, point: { x: number; y: number }, isFromKeyboard?: boolean) => void
  close: () => void
  move: (delta: number) => void
  keyHandler: (run: (anchorId: string, action: string) => void) => (pressed: object) => void
}

export const tabContextMenu = (tabsOf: () => { id: string }[]): TabMenu => {
  const legacy = useTabContextMenu(tabsOf) as unknown as Omit<TabMenu, 'isOpen'> & {
    open: Ref<boolean>
  }
  return { ...legacy, isOpen: legacy.open }
}

// A drag of a snippet tab: its id travels, and nothing of a secret one.
export const startTabDrag = (dragged: object, tabId: string): void => {
  legacyDrag(dragged as never, tabId)
}

// ── the tabs' store, as work goes on ─────────────────────────────────────────

// Puts the tab in front back where it was scrolled to, once.
export const tabScroll = (): ((pane: { setScrollTop: (top: number) => void }) => void) =>
  useTabScroll() as never

export const sessionPersistence = (asked: {
  delay: number
}): { flush: () => Promise<void>; stop: () => void } => useSessionPersistence(asked)

export interface AppUpdate {
  version: Ref<string | null>
  isBlocked: Ref<boolean>
  restart: () => Promise<void>
  dismiss: () => void
}

// Main's word of a newer build is listened for from here on.
export const listenForUpdate = (): void => {
  listenForAppUpdate()
}

export const appUpdate = (): AppUpdate => {
  const legacy = useAppUpdated() as unknown as Omit<AppUpdate, 'isBlocked'> & {
    blocked: Ref<boolean>
  }
  return { ...legacy, isBlocked: legacy.blocked }
}
