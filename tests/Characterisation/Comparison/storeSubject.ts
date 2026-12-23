// The one file that knows where the comparison store lives: what is loaded
// on each side, which viewer reads it, the prompts before work is thrown
// away, following files on disk, and what leaves through the clipboard and
// the export. The suites beside it are frozen through the conversion; only
// these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import {
  comparisonAdapters,
  comparisonFormatter,
  comparisonSemantics
} from '../../../src/App/RendererProcess/Comparison/comparisonSemantics'
import { clipboardSnippetName } from '../../../src/Modules/Cli/renderer'
import { patchFileName } from '../../../src/Modules/Clipboard/renderer'
import { createComparisonStore } from '../../../src/Modules/Comparison/Renderer/ComparisonStore/createComparisonStore'
import { DISK_NOTICE_MS as MODULE_DISK_MS } from '../../../src/Modules/Comparison/Renderer/DiskChange/diskNoticeMs'
import { snippetSource } from '../../../src/Modules/Snippets/renderer'
import { changeRegister, toCsv } from '../../../src/Modules/Spreadsheet/renderer'
import type { FormatBanner } from '../../../src/Modules/Comparison/Domain/FormatHint/FormatBanner'
import type { FormatHint } from '../../../src/Modules/Comparison/Domain/FormatHint/FormatHint'
import type { StructureDiff } from '../../../src/Modules/Comparison/Domain/Structure/StructureDiff'
import type { FilePort } from '../../../src/Modules/Comparison/Renderer/ComparisonStore/FilePort'
import type { LibraryPort } from '../../../src/Modules/Comparison/Renderer/ComparisonStore/LibraryPort'
import type { OutletPort } from '../../../src/Modules/Comparison/Renderer/ComparisonStore/OutletPort'

type Fields = Readonly<Record<string, unknown>>

// How long the label of a file changed on disk stays up.
export const DISK_NOTICE_MS: number = MODULE_DISK_MS
// How long an ordinary notice stays up.
export const NOTICE_MS = 5000

// A side as it was loaded, or what main said in place of one.
export interface Side {
  readonly path?: string | null
  readonly name: string
  readonly content?: unknown
  readonly kind?: string
  readonly sheets?: unknown
  readonly size?: number
  readonly error?: string
  readonly message?: string
  readonly snippetId?: string
  readonly ['edited']?: boolean
  readonly diskContent?: unknown
}

type Source = string | Side

// What a saved diff holds, under the names a saved file keeps them by.
interface Snapshot {
  mode?: string
  left?: Side | null
  right?: Side | null
  pasteLeft?: string
  pasteRight?: string
  pasteLeftFile?: Side | null
  pasteRightFile?: Side | null
  pasteLeftName?: string
  pasteRightName?: string
  ['renderSideBySide']?: boolean
  ['ignoreTrimWhitespace']?: boolean
  ['semanticView']?: boolean
}

interface State extends Required<Snapshot> {
  mode: string
  ['diagramFocus']: boolean
  ['structureShowAll']: boolean
  stats: { additions: number; deletions: number } | null
  notice: string | null
  diskNotice: string | null
  cliBlocked: unknown
  blockedFiles: unknown[]
  ['showSaveDialog']: boolean
  pendingReplace: Source[] | null
  replaceAfterSave: Source[] | null
  pendingPick: { side: string; file: Side } | null
  pickAfterSave: { side: string; file: Side } | null
  ['diffSaved']: boolean
  dismissedFormatHint: { left: unknown; right: unknown }
}

interface Readers {
  isReady(): boolean
  hasActive(): boolean
  isIdentical(): boolean
  isSpreadsheet(): boolean
  hasUnsavedWork(): boolean
  isSavedDiff(): boolean
  canSave(): boolean
  leftComparable(): Fields | null
  rightComparable(): Fields | null
  structuredFormat(): string | null
  delimitedFormat(): string | null
  canCompareStructure(): boolean
  canCompareDiagram(): boolean
  canCompareDeps(): boolean
  structureLabelKey(): string
  structureDiff(): StructureDiff | null
  lockPair(): { left: Fields; right: Fields } | null
  semanticKind(): string | null
  comparableKind(): string
  gridSheets(): { left: unknown[]; right: unknown[] }
  isStreamed(): boolean
  isStreamedPairReady(): boolean
  leftFormatHint(): FormatHint | null
  rightFormatHint(): FormatHint | null
  formatBanner(): FormatBanner | null
}

interface Actions {
  pick(side: string): Promise<void>
  drop(side: string, path: string): Promise<void>
  receive(side: string, file: Side | null | undefined): void
  dropFiles(sources: Source[], targetSide?: string | null): Promise<void>
  confirmReplace(): Promise<void>
  replaceAfterSaving(): void
  finishReplaceAfterSave(): Promise<void>
  cancelReplace(): void
  confirmPick(): void
  pickAfterSaving(): void
  finishPickAfterSave(): void
  cancelPick(): void
  markSaved(): void
  finishSave(wasPaste: boolean, ttlHours?: number | null): Promise<void>
  comparePasted(): void
  togglePasteMode(): void
  receivePasteFile(side: string, file: Side | null | undefined): void
  pastePickFile(side: string): Promise<void>
  clearPasteFile(side: string): void
  refreshFromDisk(): Promise<void>
  showDiskNotice(text: string): void
  dismissDiskNotice(): void
  swap(): void
  formatSide(side: 'left' | 'right'): void
  formatBoth(): void
  dismissFormatHint(side: 'left' | 'right'): void
  dismissFormatHints(sides: readonly ('left' | 'right')[]): void
  snapshot(): Snapshot
  restore(payload: Snapshot): void
  clear(): void
  showNotice(text: string): void
  dismissCliBlocked(): void
  copyDiff(): Promise<void>
  copyDiffAsFile(): Promise<void>
  copySide(side: 'left' | 'right'): Promise<void>
  patchedSides(): Promise<{ left: Side; right: Side } | null>
  exportDiff(): Promise<void>
  exportChangeRegister(sheets: unknown[]): Promise<void>
  importSnippets(): Promise<void>
  dropSnippets(ids: string[], targetSide?: string | null): Promise<void>
  saveClipboardSnippet(text: unknown): Promise<void>
  openFromQuickLook(payload: unknown): Promise<void>
}

export type ComparisonStore = State & Readers & Actions

// What the store reaches outside itself, scripted, and what it did there.
export interface World {
  // What the file picker answers, one a pick.
  picks: (Side | null)[]
  // The paths the two-file picker answers.
  pairPaths: string[]
  // What each path reads as; a path that is not here cannot be read.
  disk: Record<string, Side | null>
  readonly reads: { path: string; isQuiet: boolean }[]
  readonly exports: { text: string; format: string; name: string }[]
  exportAnswer: Fields | null
  readonly copied: string[]
  readonly copiedFiles: { name: string; content: string }[]
  isClipboardWorking: boolean
  // The library, and what importing into it answers.
  snippets: { id: string; name: string; content: string; isSecret?: boolean }[]
  importAnswer: { ok: true; ['value']: number } | { ok: false; error: string }
  readonly created: Fields[]
  // The snippet open in the editor, by id.
  editing(): string | null
  // How many times the library was read again.
  reloads(): number
  // Saved diffs by id.
  saved: Record<string, Snapshot>
}

function filesOf(world: World): FilePort {
  return {
    pick: async () => Promise.resolve(world.picks.shift() ?? null),
    pickPair: async () => Promise.resolve(world.pairPaths),
    read: async (path, isQuiet): Promise<Side | null> => {
      world.reads.push({ path, isQuiet })
      if (!(path in world.disk)) throw new Error(`cannot read ${path}`)
      return Promise.resolve(world.disk[path] ?? null)
    }
  }
}

function outletOf(world: World): OutletPort {
  return {
    copyText: async (text): Promise<{ ok: boolean }> => {
      if (world.isClipboardWorking) world.copied.push(text)
      return Promise.resolve({ ok: world.isClipboardWorking })
    },
    copyFile: async (name, content): Promise<string | null> => {
      if (world.isClipboardWorking) world.copiedFiles.push({ name, content })
      return Promise.resolve(world.isClipboardWorking ? name : null)
    },
    exportText: async (asked): Promise<{ ok: boolean; isUnwritable: boolean }> => {
      world.exports.push(asked)
      return Promise.resolve({
        ok: world.exportAnswer?.['ok'] === true,
        isUnwritable: world.exportAnswer?.['error'] === 'not-written'
      })
    },
    patchFileName
  }
}

// The library as the store reaches it, and what it did there.
function libraryOf(
  world: World
): LibraryPort & { editing: () => string | null; reloads: () => number } {
  const known = new Set(world.snippets.map((kept) => kept.id))
  let editing: string | null = null
  let reloads = 0
  const library: LibraryPort = {
    importFromFile: async () => Promise.resolve(world.importAnswer),
    sourceOf: async (id) => {
      const kept = world.snippets.find((snippet) => snippet.id === id)
      if (!kept) return Promise.resolve(null)
      return Promise.resolve(kept.isSecret === true ? 'secret' : snippetSource(kept, kept.content))
    },
    keepClipboard: async (text, language) => {
      world.created.push({ name: clipboardSnippetName(), content: text, language })
      editing = `created-${world.created.length.toString()}`
      return Promise.resolve()
    },
    openSnippet: (id): void => {
      if (!known.has(id)) reloads += 1
      editing = id
    },
    savedDiff: async (id) => Promise.resolve(world.saved[id] ?? null)
  }
  return { ...library, editing: () => editing, reloads: () => reloads }
}

// The store is asked for a register of sheets; it takes the finished one.
function withRegister(store: object): ComparisonStore {
  const exportSheets = async (sheets: unknown[]): Promise<void> => {
    const rows = changeRegister(sheets as never)
    const keep = Reflect.get(store, 'exportChangeRegister') as (register: object) => Promise<void>
    await keep.call(store, { count: rows.length - 1, text: toCsv(rows) })
  }
  return new Proxy(store, {
    get: (target, key): unknown =>
      key === 'exportChangeRegister' ? exportSheets : Reflect.get(target, key)
  }) as ComparisonStore
}

type TypedStore = ReturnType<ReturnType<typeof createComparisonStore>>

// A comparison store over a scripted world. The world may be changed
// before anything is asked of the store.
export function openComparison(given: Partial<World> = {}): {
  store: ComparisonStore
  world: World
  // The store as the module types it, for what the frozen suite never asked.
  typed: TypedStore
} {
  setActivePinia(createPinia())
  localStorage.clear()
  const world: World = {
    picks: [],
    pairPaths: [],
    disk: {},
    reads: [],
    exports: [],
    exportAnswer: { ok: true },
    copied: [],
    copiedFiles: [],
    isClipboardWorking: true,
    snippets: [],
    importAnswer: { ok: true, value: 0 },
    created: [],
    editing: () => null,
    reloads: () => 0,
    saved: {},
    ...given
  }
  const library = libraryOf(world)
  world.editing = library.editing
  world.reloads = library.reloads
  const useStore = createComparisonStore({
    files: filesOf(world),
    outlet: outletOf(world),
    adapters: comparisonAdapters,
    semantics: comparisonSemantics,
    formatter: comparisonFormatter,
    library
  })
  return { store: withRegister(useStore()), world, typed: useStore() }
}

// A text file as main serves it.
export const fileAt = (name: string, content = `content of ${name}`): Side => ({
  path: `/tmp/${name}`,
  name,
  content
})
