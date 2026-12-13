// The one file that knows where the window's store-bound composables live:
// the copy as a file, the rows of the saved diffs, the drops on the window and
// on a snippet, the first-run examples, Home's rows, the keys of presentation,
// a row's tag word, where a save lands, the snippet's document menu, its
// format and name completion, the refresh on focus and the save as a file.
// The suites beside it are frozen through the conversion; only these bindings
// move.
import { vi } from 'vitest'
import type { ComputedRef, Ref, WritableComputedRef } from 'vue'
import type { NameComplete } from '../../../src/Modules/Cli/Renderer/useNameComplete'
import type { SavedDiff } from '../../../src/Modules/Vault/Domain/SavedDiff'
import * as copyAsFile from '../../../src/renderer/src/composables/useCopyAsFile'
import * as diffRows from '../../../src/renderer/src/composables/useDiffRows'
import * as fileDrop from '../../../src/renderer/src/composables/useFileDrop'
import * as firstRun from '../../../src/renderer/src/composables/useFirstRunExamples'
import * as homeActions from '../../../src/renderer/src/composables/useHomeActions'
import * as presentationKeys from '../../../src/renderer/src/composables/usePresentationKeys'
import * as rowTags from '../../../src/renderer/src/composables/useRowTags'
import * as saveDiffTarget from '../../../src/renderer/src/composables/useSaveDiffTarget'
import * as snippetDocMenu from '../../../src/renderer/src/composables/useSnippetDocMenu'
import * as snippetFileDrop from '../../../src/renderer/src/composables/useSnippetFileDrop'
import * as snippetFormat from '../../../src/renderer/src/composables/useSnippetFormat'
import * as nameComplete from '../../../src/renderer/src/composables/useSnippetNameComplete'
import * as focusRefresh from '../../../src/renderer/src/composables/useWindowFocusRefresh'
import * as fileSave from '../../../src/renderer/src/utils/snippetFileSave'

// ── the copy as a file ───────────────────────────────────────────────────────

type FileToCopy = { name: string; content: string } | { error: string }

export interface CopyAsFile {
  supported: Ref<boolean>
  copyFile: (file: FileToCopy) => Promise<boolean>
}

export const useCopyAsFile = (): CopyAsFile => copyAsFile.useCopyAsFile()

// A fresh window: whether a file can be copied is asked of main once per
// process, so each case loads its own copy and is handed its composable.
export const loadCopyAsFile = async (): Promise<() => CopyAsFile> => {
  vi.resetModules()
  const own = await import('../../../src/renderer/src/composables/useCopyAsFile')
  return (): CopyAsFile => own.useCopyAsFile()
}

// ── the rows of the saved diffs ──────────────────────────────────────────────

export interface DiffRow {
  entry: SavedDiff
  group: string
  index: number
}

export interface DiffRows {
  rows: ComputedRef<DiffRow[]>
  ['items']: ComputedRef<SavedDiff[]>
  ['filtering']: ComputedRef<boolean>
}

export interface RowFilter {
  search: string
  tags: string[]
}

export const OWN_GROUPS: readonly string[] = diffRows.OWN_GROUPS
export const RECEIVED_GROUPS: readonly string[] = diffRows.RECEIVED_GROUPS

export const useDiffRows = (filter: () => RowFilter, groups: readonly string[]): DiffRows =>
  diffRows.useDiffRows(filter, [...groups])

// ── the drops ────────────────────────────────────────────────────────────────

export interface DropTarget {
  closest?: (selector: string) => object | null
}

export interface DragPress {
  ['dataTransfer']?: {
    types?: readonly string[]
    ['getData']?: (type: string) => string
    files?: readonly object[]
  }
  target?: DropTarget | null
  clientX?: number
  preventDefault?: () => void
}

// The comparison a drop lands in, by what the drop reaches.
export interface DropComparison {
  left?: unknown
  right?: unknown
  dropFiles: (sources: readonly unknown[], side?: string | null) => unknown
  dropSnippets: (ids: readonly string[], side?: string | null) => unknown
  showNotice?: (text: string) => void
}

type DragEventName = 'dragenter' | 'dragover' | 'dragleave' | 'dragend' | 'drop'

export interface WindowDrop {
  active: ComputedRef<boolean>
  dragKind: Ref<'files' | 'snippet' | 'diff'>
  needsDiffRegion: ComputedRef<boolean>
  ['handlers']: Record<DragEventName, (pressed: DragPress) => unknown>
  onDragEnter: (pressed: DragPress) => void
  onDragOver: (pressed: DragPress) => void
  onDragLeave: () => void
  onDragEnd: () => void
  onDrop: (pressed: DragPress) => Promise<void>
}

export const useWindowFileDrop = (store: DropComparison, suppressed: Ref<boolean>): WindowDrop =>
  fileDrop.useWindowFileDrop(store, suppressed)

export type ApplyText = (content: string, name: string, path: string) => void

export const useFileTextDrop = (
  apply: ApplyText
): { onDropFile: (pressed: DragPress) => Promise<void> } => fileDrop.useFileTextDrop(apply)

export const useSnippetFileDrop = (tabs: {
  openSnippet: (draft: object, title: string) => void
}): { onDropFile: (pressed: DragPress) => Promise<void> } =>
  snippetFileDrop.useSnippetFileDrop(tabs)

// ── the library's first run, and Home's rows ─────────────────────────────────

export const seedFirstRunExamples = async (): Promise<void> => firstRun.seedFirstRunExamples()

interface HomeRow {
  kind: string
  id: string
  name?: string
  action?: string
}

export interface HomeActions {
  openItem: (row: HomeRow) => Promise<unknown>
  deleteItem: (row: HomeRow) => void
}

export const useHomeActions = (): HomeActions => homeActions.useHomeActions()

// ── presentation ─────────────────────────────────────────────────────────────

export interface KeyPress {
  key: string
  preventDefault: () => void
  target: Element | null
}

export const presentationKeydown = (
  pressed: KeyPress,
  mode: { presenting: Ref<boolean>; exit: () => void }
): void => {
  presentationKeys.presentationKeydown(pressed as unknown as KeyboardEvent, mode)
}

export const usePresentationKeys = (): void => {
  presentationKeys.usePresentationKeys()
}

// ── a row's tag word, and where a save lands ─────────────────────────────────

export interface RowTags {
  shown: ComputedRef<string[]>
  showing: ComputedRef<boolean>
}

export const useRowTags = (tags: () => string[]): RowTags => rowTags.useRowTags(tags)

interface SaveOpening {
  name: string
  ['secure']: boolean
  ttl: number
  tags: string[]
}

interface SaveDraft {
  name: string
  ttlHours: number | null
  snapshot: object
  tags?: string[]
}

export interface SaveDiffTarget {
  entry: ComputedRef<SavedDiff | null>
  isUpdate: ComputedRef<boolean>
  ['initial']: () => SaveOpening
  commit: (draft: SaveDraft) => Promise<string | null>
}

export const useSaveDiffTarget = (): SaveDiffTarget =>
  saveDiffTarget.useSaveDiffTarget() as unknown as SaveDiffTarget

// ── the snippet's document ───────────────────────────────────────────────────

export interface DocMenuProps {
  name: string
  content: string
  language: string
  snippetId: string | null
  ['secret']?: boolean
  hasContent: boolean
  canRepair?: boolean
}

interface MenuEntry {
  action: string
  label: string
  icon: string
  keys?: string
  ['disabled']?: boolean
}

interface DocMenu {
  ['items']: ComputedRef<MenuEntry[]>
  onAction: (action: string) => unknown
}

type Emit = (event: string) => void
type DocMenuOf = (props: DocMenuProps, emit: Emit) => DocMenu

export const useSnippetDocMenu: DocMenuOf = (props, emit) =>
  snippetDocMenu.useSnippetDocMenu(props, emit)

// A fresh window, for a menu over a platform asked anew whether it copies files.
export const loadSnippetDocMenu = async (): Promise<DocMenuOf> => {
  vi.resetModules()
  const own = await import('../../../src/renderer/src/composables/useSnippetDocMenu')
  return (props, emit) => own.useSnippetDocMenu(props, emit)
}

export interface SnippetFormat {
  type: WritableComputedRef<string>
  canFormat: ComputedRef<boolean>
  format: () => void
}

export const useSnippetFormat = (opts: {
  content: Ref<string>
  language: Ref<string>
  apply: (text: string) => void
  refuse?: (type: string) => void
}): SnippetFormat => snippetFormat.useSnippetFormat(opts)

export type { NameComplete }

export const useSnippetNameComplete = (name: Ref<string>, readonly?: Ref<boolean>): NameComplete =>
  nameComplete.useSnippetNameComplete(name, readonly) as unknown as NameComplete

// ── the window ───────────────────────────────────────────────────────────────

export const useWindowFocusRefresh = (): void => {
  focusRefresh.useWindowFocusRefresh()
}

export const saveTabAsFile = async (tabId: string): Promise<unknown> =>
  fileSave.saveTabAsFile(tabId)
