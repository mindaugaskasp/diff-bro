// The one file that knows where the comparison store lives: what is loaded
// on each side, which viewer reads it, the prompts before work is thrown
// away, following files on disk, and what leaves through the clipboard and
// the export. The suites beside it are frozen through the conversion; only
// these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { useSnippetStore } from '../../../src/App/Renderer/useSnippetStore'
import { useVaultStore } from '../../../src/App/Renderer/useVaultStore'
import type {
  FormatBanner,
  FormatHint
} from '../../../src/Modules/Comparison/Domain/mergeFormatBanner'
import type { StructureDiff } from '../../../src/Modules/Comparison/Domain/TreeRow'
import {
  DISK_NOTICE_MS as LEGACY_DISK_MS,
  useDiffStore
} from '../../../src/renderer/src/stores/diffStore.js'

type Fields = Readonly<Record<string, unknown>>

// How long the label of a file changed on disk stays up.
export const DISK_NOTICE_MS: number = LEGACY_DISK_MS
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

export type Source = string | Side

// What a saved diff holds, under the names a saved file keeps them by.
export interface Snapshot {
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

const READERS: Readonly<Record<string, string>> = {
  isReady: 'ready',
  isIdentical: 'identical',
  isStreamedPairReady: 'streamedPairReady'
}
const ACTIONS: Readonly<Record<string, string>> = {
  replaceAfterSaving: 'saveThenReplace',
  pickAfterSaving: 'saveThenPick'
}
const GETTERS = new Set([
  'ready',
  'hasActive',
  'identical',
  'isSpreadsheet',
  'hasUnsavedWork',
  'isSavedDiff',
  'canSave',
  'leftComparable',
  'rightComparable',
  'structuredFormat',
  'delimitedFormat',
  'canCompareStructure',
  'canCompareDiagram',
  'canCompareDeps',
  'structureLabelKey',
  'structureDiff',
  'lockPair',
  'semanticKind',
  'comparableKind',
  'gridSheets',
  'isStreamed',
  'streamedPairReady',
  'leftFormatHint',
  'rightFormatHint',
  'formatBanner'
])

// The legacy store behind the store as it will be: its getters are asked
// as functions, and two actions go by the names they will have.
function facadeOf(legacy: object): ComparisonStore {
  return new Proxy(legacy, {
    get(target, key): unknown {
      const name = String(key)
      const getter = READERS[name] ?? name
      if (GETTERS.has(getter)) return (): unknown => Reflect.get(target, getter)
      const held: unknown = Reflect.get(target, ACTIONS[name] ?? name)
      // An action runs against the store itself, whose getters are values.
      return typeof held === 'function' ? (held.bind(target) as unknown) : held
    },
    ['set']: (target, key, held): boolean => Reflect.set(target, key, held)
  }) as ComparisonStore
}

function scriptWindow(world: World): void {
  const answer = (): Fields => ({ ok: world.isClipboardWorking })
  Reflect.set(window, 'api', {
    openFile: async (): Promise<Side | null> => Promise.resolve(world.picks.shift() ?? null),
    readFile: async (path: string, options?: { ['quiet']?: boolean }): Promise<Side | null> => {
      world.reads.push({ path, isQuiet: options?.quiet === true })
      if (!(path in world.disk)) throw new Error(`cannot read ${path}`)
      return Promise.resolve(world.disk[path] ?? null)
    },
    exportDiffFile: async (asked: World['exports'][number]): Promise<Fields | null> => {
      world.exports.push(asked)
      return Promise.resolve(world.exportAnswer)
    },
    copyText: async (text: string): Promise<Fields> => {
      if (world.isClipboardWorking) world.copied.push(text)
      return Promise.resolve(answer())
    },
    copyAsFile: async (name: string, content: string): Promise<Fields> => {
      if (world.isClipboardWorking) world.copiedFiles.push({ name, content })
      return Promise.resolve({ ...answer(), name })
    }
  })
}

interface LegacySnippets {
  entries: Fields[]
  editingSnippet: { id: string } | null
  load: (id: string) => Promise<string | null>
  importFromFile: () => Promise<World['importAnswer']>
  create: (draft: Fields) => Promise<string | null>
  reload: () => void
}

function scriptStores(world: World): { editing: () => string | null; reloads: () => number } {
  const snippets = useSnippetStore() as unknown as LegacySnippets
  let reloads = 0
  const entriesOf = (): Fields[] =>
    world.snippets.map(({ id, name, isSecret }) => ({
      id,
      name,
      tags: [],
      secret: isSecret === true
    }))
  snippets.entries = entriesOf()
  snippets.load = async (id): Promise<string | null> =>
    Promise.resolve(world.snippets.find((kept) => kept.id === id)?.content ?? null)
  snippets.importFromFile = async (): Promise<World['importAnswer']> =>
    Promise.resolve(world.importAnswer)
  snippets.create = async (draft): Promise<string | null> => {
    world.created.push(draft)
    return Promise.resolve(`created-${world.created.length.toString()}`)
  }
  snippets.reload = (): void => {
    reloads += 1
    snippets.entries = entriesOf()
  }
  const vault = useVaultStore() as unknown as { load: (id: string) => Promise<Snapshot | null> }
  vault.load = async (id): Promise<Snapshot | null> => Promise.resolve(world.saved[id] ?? null)
  return { editing: () => snippets.editingSnippet?.id ?? null, reloads: () => reloads }
}

// A comparison store over a scripted world. The world may be changed
// before anything is asked of the store.
export function openComparison(given: Partial<World> = {}): {
  store: ComparisonStore
  world: World
} {
  setActivePinia(createPinia())
  localStorage.clear()
  const world: World = {
    picks: [],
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
  scriptWindow(world)
  const store = facadeOf(useDiffStore())
  const stores = scriptStores(world)
  world.editing = stores.editing
  world.reloads = stores.reloads
  return { store, world }
}

// A text file as main serves it.
export const fileAt = (name: string, content = `content of ${name}`): Side => ({
  path: `/tmp/${name}`,
  name,
  content
})
