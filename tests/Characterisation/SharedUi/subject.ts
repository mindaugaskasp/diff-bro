// The one file that knows where the window's generic composables and their
// small rules live: the two-step confirm, the data folder, the hover popover,
// the matrix rain, the new-row marker, the row drag, the keys of the sidebar,
// the tabs and find, the snippet editor's views, the markup of a textarea, the
// version pair, the toolbar that folds, the tag sections and the sidebar and
// history grips. The suites beside it are frozen through the conversion; only
// these bindings move.
import { vi } from 'vitest'
import type { ComputedRef, Ref } from 'vue'
import {
  EXPLICIT_LANGUAGES as OWN_LANGUAGES,
  HISTORY_WIDTH as OWN_HISTORY_WIDTH
} from '../../../src/Modules/Snippets/renderer'
import { applyMarkdownAction as ownMarkdown } from '../../../src/Modules/TextTools/renderer'
import * as historyResize from '../../../src/App/RendererProcess/Snippets/useHistoryResize'
import * as sidebarResize from '../../../src/App/RendererProcess/Sidebar/useSidebarResize'
import * as tagSections from '../../../src/App/RendererProcess/Sidebar/useTagSections'
import * as repairConfirm from '../../../src/Modules/Snippets/Renderer/Editor/useRepairConfirm'
import * as snippetEditorView from '../../../src/Modules/Snippets/Renderer/Editor/useSnippetEditorView'
import * as snippetFindKeys from '../../../src/Modules/Snippets/Renderer/Editor/useSnippetFindKeys'
import * as versionPair from '../../../src/Modules/Snippets/Renderer/History/useVersionPair'
import { ageOf as typedAgeOf } from '../../../src/Shared/Ui/Row/ageOf'
import { clampSidebarWidth as typedClamp } from '../../../src/Shared/Ui/Sidebar/clampSidebarWidth'
import * as findKeys from '../../../src/Shared/Ui/Keyboard/findKeyAction'
import { foldedIds as typedFolded } from '../../../src/Shared/Ui/Toolbar/foldedIds'
import { iconBarWidths as typedIconBar } from '../../../src/Shared/Ui/Toolbar/iconBarWidths'
import { injectRowReorder as typedInject } from '../../../src/Shared/Ui/Row/injectRowReorder'
import { isEditableTarget as typedEditable } from '../../../src/Shared/Ui/Keyboard/isEditableTarget'
import { isPasteChord as typedChord } from '../../../src/Shared/Ui/Keyboard/isPasteChord'
import { NEW_ROW_TTL_MS as TYPED_TTL } from '../../../src/Shared/Ui/Row/newRowTtlMs'
import { provideRowReorder as typedProvide } from '../../../src/Shared/Ui/Row/provideRowReorder'
import { REORDER_DRAG_TYPE as TYPED_DRAG_TYPE } from '../../../src/Shared/Ui/Row/reorderDragType'
import * as ownRowKind from '../../../src/Shared/Ui/Row/rowKind'
import * as ownRecent from '../../../src/Shared/Ui/Sidebar/sidebarRecent'
import { sidebarWidthOf as typedWidthOf } from '../../../src/Shared/Ui/Sidebar/sidebarWidthOf'
import { SIDEBAR_WIDTH_RANGE } from '../../../src/Shared/Ui/Sidebar/sidebarWidthRange'
import { tabCycleAction as typedCycle } from '../../../src/Shared/Ui/Keyboard/tabCycleAction'
import * as armedAction from '../../../src/Shared/Ui/Control/useArmedAction'
import * as hoverReveal from '../../../src/Shared/Ui/Menu/useHoverReveal'
import * as matrixRain from '../../../src/Shared/Ui/Theme/useMatrixRain'
import { useNewRowMarker as typedMarker } from '../../../src/Shared/Ui/Row/useNewRowMarker'
import { usePasteShortcut as typedPaste } from '../../../src/Shared/Ui/Keyboard/usePasteShortcut'
import { useRowReorder as typedReorder } from '../../../src/Shared/Ui/Row/useRowReorder'
import * as sidebarNavKeys from '../../../src/Shared/Ui/Keyboard/useSidebarNavKeys'
import { useTabCycleKeys as typedCycleKeys } from '../../../src/Shared/Ui/Keyboard/useTabCycleKeys'
import * as textareaMarkup from '../../../src/Shared/Ui/Markup/useTextareaMarkup'
import * as toolbarOverflow from '../../../src/Shared/Ui/Toolbar/useToolbarOverflow'
import { allMessages } from '../../../src/Shared/I18n/allMessages'
import { ICONS } from '../../../src/Shared/Ui/Icons/icons'

const newRowMarker = { NEW_ROW_TTL_MS: TYPED_TTL, useNewRowMarker: typedMarker }
const pasteShortcut = {
  isEditableTarget: typedEditable,
  isPasteChord: typedChord,
  usePasteShortcut: typedPaste
}
const rowReorder = {
  REORDER_DRAG_TYPE: TYPED_DRAG_TYPE,
  useRowReorder: typedReorder,
  provideRowReorder: typedProvide,
  injectRowReorder: typedInject
}
const tabCycleKeys = { tabCycleAction: typedCycle, useTabCycleKeys: typedCycleKeys }
const barFit = { foldedIds: typedFolded, iconBarWidths: typedIconBar }
const relativeTime = { ago: typedAgeOf }
const sidebarWidth = {
  SIDEBAR_W: SIDEBAR_WIDTH_RANGE.designed,
  SIDEBAR_MIN: SIDEBAR_WIDTH_RANGE.least,
  SIDEBAR_MAX: SIDEBAR_WIDTH_RANGE.most,
  clampSidebarWidth: typedClamp,
  readSidebarWidth: typedWidthOf
}

// ── the two-step confirm and the data folder ─────────────────────────────────

export interface ArmedAction {
  armed: Ref<boolean>
  trigger: () => void
}

export const useArmedAction = (run: () => void, windowMs?: number): ArmedAction =>
  armedAction.useArmedAction(run, windowMs)

// A fresh window: the folder is asked of main once per process, so each case
// loads its own copy of the module and is handed its composable.
export const loadStorageFolder = async (): Promise<() => Ref<string>> => {
  vi.resetModules()
  const own = await import('../../../src/App/RendererProcess/Vault/useStorageFolder')
  return own.useStorageFolder
}

// ── confirms, popovers and the editor's views ────────────────────────────────

export interface FormatConfirm {
  asking: Ref<boolean>
  request: () => void
  confirm: () => void
  cancel: () => void
}

export const useFormatConfirm = (args: { isSaved: Ref<boolean>; run: () => void }): FormatConfirm =>
  repairConfirm.useRepairConfirm(args)

interface EscapePress {
  key: string
  stopPropagation?: () => void
}

export interface HoverReveal {
  open: Ref<boolean>
  enter: () => void
  leave: () => void
  onKeydown: (pressed: EscapePress) => void
}

export const useHoverReveal = (opts?: { closeMs?: number }): HoverReveal =>
  hoverReveal.useHoverReveal(opts)

export const useSnippetEditorView = (args: {
  layout: () => void
  toggleReveal: () => void
}): { plain: Ref<boolean>; revealAndLayout: () => void } =>
  snippetEditorView.useSnippetEditorView(args)

// ── the matrix rain ──────────────────────────────────────────────────────────

export const useMatrixRain = (
  canvas: Ref<HTMLCanvasElement | null>,
  props: { readonly ['fill']: boolean }
): void => {
  matrixRain.useMatrixRain(canvas, props)
}

// ── the new-row marker ───────────────────────────────────────────────────────

export type RowPlace = 'visible' | 'filtered' | 'elsewhere'

export interface NewRowMarkerOptions {
  markedId: () => string | null
  locate: (id: string) => RowPlace
  retire: () => void
  onHidden?: (id: string) => void
  open?: () => void
}

export const NEW_ROW_TTL_MS: number = newRowMarker.NEW_ROW_TTL_MS

export const useNewRowMarker = (options: NewRowMarkerOptions): void => {
  newRowMarker.useNewRowMarker(options)
}

// ── the keys ─────────────────────────────────────────────────────────────────

export interface ChordPress {
  key: string
  ['ctrlKey']: boolean
  ['metaKey']: boolean
  ['altKey']: boolean
  ['shiftKey']: boolean
}

export const isPasteChord = (pressed: ChordPress): boolean => pasteShortcut.isPasteChord(pressed)

export interface EditableLike {
  tagName: string
  ['isContentEditable']?: boolean
}

export const isEditableTarget = (target: EditableLike | null): boolean =>
  pasteShortcut.isEditableTarget(target)

export const usePasteShortcut = (onPaste: () => void): void => {
  pasteShortcut.usePasteShortcut(onPaste)
}

export interface NavPress {
  key: string
  preventDefault: () => void
}

export const useSidebarNavKeys = (
  ids: Ref<string[]>,
  current: Ref<string>,
  select: (id: string) => void
): ((pressed: NavPress) => void) => {
  const onKeydown = sidebarNavKeys.useSidebarNavKeys(ids, current, select)
  return (pressed): void => {
    onKeydown(pressed as unknown as KeyboardEvent)
  }
}

export type TabCycle = 'tab-next' | 'tab-prev'

export const tabCycleAction = (pressed: KeyboardEvent): TabCycle | null =>
  tabCycleKeys.tabCycleAction(pressed)

export const useTabCycleKeys = (run: (action: TabCycle) => void): void => {
  tabCycleKeys.useTabCycleKeys(run)
}

export interface FindPress {
  key: string
  code?: string
  ['metaKey']: boolean
  ['ctrlKey']: boolean
  ['altKey']: boolean
  ['shiftKey']: boolean
}

export const findKeyAction = (
  pressed: FindPress,
  platform: { isMac: boolean }
): 'find' | 'replace' | null => findKeys.findKeyAction(pressed, platform)

export const useSnippetFindKeys = (args: {
  root: Ref<HTMLElement | null>
  editing: Ref<boolean>
  openFind: (withReplace: boolean) => void
  isMac?: boolean
}): (() => void) => snippetFindKeys.useSnippetFindKeys(args)

// ── the row drag ─────────────────────────────────────────────────────────────

interface RowAt {
  group: string
  index: number
}

export interface DragPress {
  ['dataTransfer']?: {
    effectAllowed: string
    dropEffect: string
    ['setData']: (type: string, text: string) => void
  } | null
  preventDefault: () => void
  clientY: number
  currentTarget?: { ['getBoundingClientRect']: () => { top: number; height: number } } | null
}

interface RowHandlers {
  dragover?: (pressed: DragPress) => void
  drop?: (pressed: DragPress) => void
  dragend?: () => void
}

// What a row outside a reorderable list is handed.
export interface RowDrag {
  onDragStart: (pressed: DragPress, row: RowAt) => void
  handlersFor: (group: string, index: number) => RowHandlers
  classFor: (group: string, index: number) => string
  markerFor: (group: string, index: number) => string
}

export interface RowReorder extends RowDrag {
  onDragOver: (pressed: DragPress, row: RowAt) => void
  onDrop: (pressed: DragPress, row: RowAt) => void
  onDragEnd: () => void
  isReordering: ComputedRef<boolean>
}

type Commit = (group: string, from: number, to: number) => void

export const REORDER_DRAG_TYPE: string = rowReorder.REORDER_DRAG_TYPE

export const useRowReorder = (args: { commit: Commit }): RowReorder =>
  rowReorder.useRowReorder(args)

export const provideRowReorder = (commit: Commit): RowReorder =>
  rowReorder.provideRowReorder(commit)

export const injectRowReorder = (): RowDrag => rowReorder.injectRowReorder()

// ── the textarea, the version pair and the toolbar ───────────────────────────

export interface Marked {
  text: string
  start: number
  end: number
}

export interface TextareaLike {
  selectionStart: number | null
  selectionEnd: number | null
  focus: () => void
  setSelectionRange: (start: number, end: number) => void
}

export const applyMarkdownAction = (id: string, marked: Marked): Marked | null =>
  ownMarkdown(id, marked)

export const useTextareaMarkup = (
  node: Ref<TextareaLike | null>,
  text: Ref<string>
): { applySelectionEdit: (transform: (marked: Marked) => Marked | null) => void } =>
  textareaMarkup.useTextareaMarkup(node, text)

export interface VersionPair {
  selected: Ref<number>
  pair: Ref<{ before: string; after: string }>
  select: (index: number, prevIndex: number) => Promise<void>
}

export const useVersionPair = (textAt: (index: number) => Promise<string>): VersionPair =>
  versionPair.useVersionPair(textAt)

export interface BarRow {
  id: string
  isPinned: boolean
  isLabelled?: boolean
}

export interface ToolbarOverflow {
  folded: Ref<string[]>
  measure: () => void
  remeasure: () => Promise<void>
}

export const useToolbarOverflow = (
  refs: { host: Ref<HTMLElement | null>; group: Ref<HTMLElement | null> },
  opts: { rows: () => BarRow[]; order: () => string[]; signature: Ref<string> }
): ToolbarOverflow =>
  toolbarOverflow.useToolbarOverflow(refs, {
    ...opts,
    signature: opts.signature as unknown as () => string
  })

export const foldedIds = (opts: {
  widths: Record<string, number>
  available: number
  order: string[]
  pinned?: string[]
  trigger?: number
}): string[] => barFit.foldedIds(opts)

export const iconBarWidths = (opts: {
  ids: string[]
  unit: number
  labelled: Record<string, number>
}): Record<string, number> => barFit.iconBarWidths(opts)

// ── the sidebar, its sections and its grips ──────────────────────────────────

export const useTagSections = (
  shelf: 'snippets' | 'diffs',
  searching?: Ref<boolean> | boolean
): { isOpen: (path: string) => boolean; toggle: (path: string) => void } =>
  tagSections.useTagSections(shelf, searching)

export interface PointerAt {
  clientX: number
  preventDefault?: () => void
}

export interface GripDrag {
  width: Ref<number>
  resizing: Ref<boolean>
  start: (at: PointerAt) => void
  end: () => void
}

export const SIDEBAR_W: number = sidebarWidth.SIDEBAR_W
export const SIDEBAR_MAX: number = sidebarWidth.SIDEBAR_MAX
export const SIDEBAR_MIN: number = sidebarWidth.SIDEBAR_MIN

export const clampSidebarWidth = (width: unknown): number => sidebarWidth.clampSidebarWidth(width)

// The width a kept file holds, clamped, or the designed one.
export const sidebarWidthOf = (raw: string | null): number => sidebarWidth.readSidebarWidth(raw)

export const useSidebarResize = (): GripDrag & { drag: (at: PointerAt) => void } =>
  sidebarResize.useSidebarResize()

export const HISTORY_WIDTH: number = OWN_HISTORY_WIDTH

export const useHistoryResize = (space: () => number): GripDrag & { reset: () => void } =>
  historyResize.useHistoryResize(space)

// ── what a row shows ─────────────────────────────────────────────────────────

export const ageOf = (stamp: number): string => relativeTime.ago(stamp)

export const rowKind = (id: string | null | undefined): { icon: string; labelKey: string } =>
  ownRowKind.rowKind(id)

export interface SavedRow {
  id: string
  name: string
  createdAt: number
  updatedAt?: number
  from?: string
}

interface RecentRow {
  kind: string
  id: string
  name: string
  at: number
  entry: object
}

export interface RecentGroup {
  key: string
  labelKey: string
  ['items']: RecentRow[]
}

export const sidebarRecent = (args: {
  diffs: SavedRow[]
  snippets: SavedRow[]
  now: number
  limit?: number
}): RecentGroup[] => ownRecent.sidebarRecent(args)

export const EXPLICIT_LANGUAGES: readonly string[] = OWN_LANGUAGES

export const isDrawableIcon = (name: string): boolean => Object.hasOwn(ICONS, name)

// The English catalogue's entry at a dotted key, or undefined.
export const catalogueMessage = (key: string): unknown =>
  key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (Reflect.get(node, part) as unknown)
          : undefined,
      allMessages().en
    )
