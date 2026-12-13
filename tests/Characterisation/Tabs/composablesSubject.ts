// The one file that knows where the composables of the tab strip live:
// its menu, what of it is off screen, the place a tab is put back to,
// the writing of the session as work goes on, the notice of a newer
// build, and a snippet document's ways in and out of editing. The suite
// beside it is frozen through the conversion; only these bindings move.
import type { Ref } from 'vue'
import { useDiffStore } from '../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../src/App/RendererProcess/Tabs/useTabsStore'
import { TAB_DRAG_TYPE } from '../../../src/Modules/Snippets/renderer'
import {
  AUTOSAVE_MS as OWN_AUTOSAVE_MS,
  appUpdateNews,
  startTabDrag as ownDrag,
  useInlineEdit,
  useSessionPersistence,
  useSnippetAutosave,
  useTabScroll
} from '../../../src/Modules/Tabs/renderer'
import { useAppUpdated } from '../../../src/Modules/Tabs/Renderer/Update/useAppUpdated'
import { useTabContextMenu } from '../../../src/Modules/Tabs/Renderer/Menu/useTabContextMenu'
import { useTabOverflow } from '../../../src/Modules/Tabs/Renderer/Strip/useTabOverflow'

export { useDiffStore, useTabsStore }
export const DRAG_TYPE: string = TAB_DRAG_TYPE
export const AUTOSAVE_MS: number = OWN_AUTOSAVE_MS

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
): { isOverflowing: Ref<boolean>; measure: () => void; revealActive: () => void } =>
  useTabOverflow(track, activeKey)

interface MenuItem {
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
  const menu = useTabContextMenu(tabsOf)
  return {
    ...menu,
    at: menu.place,
    keyHandler: (run) => (pressed) => {
      menu.keyHandler(run)(pressed as never)
    }
  }
}

// A drag of a snippet tab: its id travels, and nothing of a secret one.
export const startTabDrag = (dragged: object, tabId: string): void => {
  ownDrag(dragged as never, tabId, DRAG_TYPE)
}

// ── the tabs' store, as work goes on ─────────────────────────────────────────

// Puts the tab in front back where it was scrolled to, once.
export const tabScroll = (): ((pane: { setScrollTop: (top: number) => void }) => void) =>
  useTabScroll(useTabsStore())

export const sessionPersistence = (asked: {
  delay: number
}): { flush: () => Promise<void>; stop: () => void } => useSessionPersistence(useTabsStore(), asked)

export interface AppUpdate {
  version: Ref<string | null>
  isBlocked: Ref<boolean>
  restart: () => Promise<void>
  dismiss: () => void
}

// Main, by the two things the notice of a newer build reaches.
const bridge = (): {
  onAppUpdated: (listener: (version: string) => void) => void
  relaunch: () => Promise<unknown>
} => Reflect.get(window, 'api') as never

// Main's word of a newer build is listened for from here on.
export const listenForUpdate = (): void => {
  appUpdateNews.listen((listener) => {
    bridge().onAppUpdated(listener)
  })
}

export const appUpdate = (): AppUpdate =>
  useAppUpdated(useTabsStore(), async () => bridge().relaunch())
