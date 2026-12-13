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
import * as typedCopyAsFile from '../../../src/App/RendererProcess/Clipboard/useCopyAsFile'
import { DIFF_GROUPS } from '../../../src/App/RendererProcess/Vault/diffGroups'
import * as diffRows from '../../../src/App/RendererProcess/Vault/useDiffRows'
import { useFileTextDrop as typedFileTextDrop } from '../../../src/App/RendererProcess/Drop/useFileTextDrop'
import { useWindowFileDrop as typedWindowFileDrop } from '../../../src/App/RendererProcess/Drop/useWindowFileDrop'
import * as firstRun from '../../../src/App/RendererProcess/Onboarding/seedFirstRunExamples'
import * as homeActions from '../../../src/App/RendererProcess/Home/useHomeActions'
import { presentationKeydown as typedKeydown } from '../../../src/App/RendererProcess/Presentation/presentationKeydown'
import { usePresentationKeys as typedPresentationKeys } from '../../../src/App/RendererProcess/Presentation/usePresentationKeys'
import * as rowTags from '../../../src/App/RendererProcess/Sidebar/useRowTags'
import * as saveDiffTarget from '../../../src/App/RendererProcess/Vault/useSaveDiffTarget'
import * as snippetDocMenu from '../../../src/App/RendererProcess/Snippets/useSnippetDocMenu'
import * as snippetFileDrop from '../../../src/App/RendererProcess/Snippets/useSnippetFileDrop'
import * as snippetFormat from '../../../src/App/RendererProcess/Snippets/useSnippetFormat'
import * as nameComplete from '../../../src/App/RendererProcess/Snippets/useSnippetNameComplete'
import * as focusRefresh from '../../../src/App/RendererProcess/Window/useWindowFocusRefresh'
import * as fileSave from '../../../src/App/RendererProcess/Clipboard/saveTabAsFile'

// ── the copy as a file ───────────────────────────────────────────────────────

type FileToCopy = { name: string; content: string } | { error: string }

export interface CopyAsFile {
  supported: Ref<boolean>
  copyFile: (file: FileToCopy) => Promise<boolean>
}

// The copy answers 'copied' or 'refused'; the suite asks whether it landed.
const booleanCopy = (typed: ReturnType<typeof typedCopyAsFile.useCopyAsFile>): CopyAsFile => ({
  supported: typed.supported,
  ['copyFile']: async (file) => (await typed.copyFile(file)) === 'copied'
})

export const useCopyAsFile = (): CopyAsFile => booleanCopy(typedCopyAsFile.useCopyAsFile())

// A fresh window: whether a file can be copied is asked of main once per
// process, so each case loads its own copy and is handed its composable.
export const loadCopyAsFile = async (): Promise<() => CopyAsFile> => {
  vi.resetModules()
  const own = await import('../../../src/App/RendererProcess/Clipboard/useCopyAsFile')
  return (): CopyAsFile => booleanCopy(own.useCopyAsFile())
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

export const OWN_GROUPS: readonly string[] = DIFF_GROUPS.own
export const RECEIVED_GROUPS: readonly string[] = DIFF_GROUPS.received

export const useDiffRows = (filter: () => RowFilter, groups: readonly string[]): DiffRows =>
  diffRows.useDiffRows(filter, groups as unknown as Parameters<typeof diffRows.useDiffRows>[1])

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
  typedWindowFileDrop(store as never, suppressed) as unknown as WindowDrop

export type ApplyText = (content: string, name: string, path: string) => void

export const useFileTextDrop = (
  apply: ApplyText
): { onDropFile: (pressed: DragPress) => Promise<void> } =>
  typedFileTextDrop(apply as never) as unknown as {
    onDropFile: (pressed: DragPress) => Promise<void>
  }

export const useSnippetFileDrop = (tabs: {
  openSnippet: (draft: object, title: string) => void
}): { onDropFile: (pressed: DragPress) => Promise<void> } =>
  snippetFileDrop.useSnippetFileDrop(tabs) as unknown as {
    onDropFile: (pressed: DragPress) => Promise<void>
  }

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
  typedKeydown(pressed, { isPresenting: () => mode.presenting.value, exit: mode.exit })
}

export const usePresentationKeys = (): void => {
  typedPresentationKeys()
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

export const useSaveDiffTarget = (): SaveDiffTarget => saveDiffTarget.useSaveDiffTarget()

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
  const own = await import('../../../src/App/RendererProcess/Snippets/useSnippetDocMenu')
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
  nameComplete.useSnippetNameComplete(name, readonly)

// ── the window ───────────────────────────────────────────────────────────────

export const useWindowFocusRefresh = (): void => {
  focusRefresh.useWindowFocusRefresh()
}

export const saveTabAsFile = async (tabId: string): Promise<unknown> =>
  fileSave.saveTabAsFile(tabId)
