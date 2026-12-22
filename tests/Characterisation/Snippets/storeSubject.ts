// The one file that knows where the snippet library's store lives: the
// entries and their tags, sealing and opening through main, the two files a
// library travels in, and what it reaches of the rest of the window. The
// suites beside it are frozen through the conversion; only these bindings
// move.
//
// Main seals with a real key; its dialogs and the snippet file are a script.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { refusalText } from '../../../src/App/RendererProcess/Sharing/refusalText'
import { formatTagFor as moduleFormatTag } from '../../../src/Modules/Snippets/Domain/Tag/formatTagFor'
import { languageOf as moduleLanguageOf } from '../../../src/Modules/Snippets/Domain/Language/languageOf'
import { URL_LANGUAGE as MODULE_URL_LANGUAGE } from '../../../src/Modules/Snippets/Domain/Language/urlLanguage'
import { createSnippetStore } from '../../../src/Modules/Snippets/Renderer/Library/createSnippetStore'
import type { SnippetStore } from '../../../src/Modules/Snippets/Renderer/Library/SnippetStore'
import { snippetBinding } from '../../../src/Modules/Vault/Domain/snippetBinding'
import { snippetBindingV2 } from '../../../src/Modules/Vault/Domain/snippetBindingV2'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { detectSnippetLanguage } from '../../../src/App/RendererProcess/Snippets/detectSnippetLanguage'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'
import type { SnippetStorePorts } from '../../../src/Modules/Snippets/Renderer/Library/SnippetStorePorts'

type Bound = Parameters<SnippetStorePorts['desk']['bindingOf']>[0]

type Fields = Readonly<Record<string, unknown>>
const detect = (content: string): string => detectSnippetLanguage(content)

export const URL_LANGUAGE: string = MODULE_URL_LANGUAGE

interface Entry {
  readonly id: string
  readonly aadSalt: string
  readonly name: string
  readonly createdAt: number
  readonly updatedAt: number
  readonly language: string
  readonly detected?: string
  readonly vars?: string[]
  readonly ['favorite']: boolean
  readonly order?: number
  readonly ['secret']: boolean
  readonly color?: string
  readonly tags: string[]
  readonly iv: string
  readonly ['data']: string
  readonly history?: { savedAt: number; iv: string; ['data']: string }[]
}

// The language an entry resolves to, and the format tag a save adds.
export const languageOf = (entry: object): string => moduleLanguageOf(entry)
export const formatTagFor = (language: unknown, content: string): string | null =>
  moduleFormatTag(language as string | undefined, content, detect)

// ── main, by meaning ─────────────────────────────────────────────────────────

interface Main {
  // The keychain refuses, so nothing seals or opens.
  isKeyAvailable: boolean
  // What the file picker answers: a file, null when closed, or a refusal.
  picked: { name: string; content: unknown } | { refusal: string } | null
  // What opening a snippet file comes to.
  opened: { bundle: unknown; signer: string | null } | { refusal: string } | null
  trusted: { fingerprint: string; label: string }[]
  readonly exported: { bundle: Fields; passphrase: unknown; defaultName: unknown }[]
}

interface Desk {
  newRow: string | null
  sidebarTags: string[]
  diffs: { name: string; tags: string[] }[]
}

interface World {
  key: Uint8Array
  main: Main
  desk: Desk
}

const newDesk = (): Desk => ({ newRow: null, sidebarTags: [], diffs: [] })

const world: World = { key: randomBytes(32), main: newMain(), desk: newDesk() }

function newMain(): Main {
  return { isKeyAvailable: true, picked: null, opened: null, trusted: [], exported: [] }
}

const KEPT_AS = 'diffbro.snippets'
const LOCKED = 'vault-key-unavailable'

function parsedOrEmpty(text: string | null): unknown {
  try {
    return text === null ? {} : (JSON.parse(text) as unknown)
  } catch {
    return {}
  }
}

function openedAnswer(): unknown {
  const { opened } = world.main
  if (opened === null) return err('cancelled')
  return 'refusal' in opened ? err(opened.refusal) : ok(opened)
}

function pickedFile(): Fields | null {
  const { picked } = world.main
  return picked !== null && 'refusal' in picked ? { error: picked.refusal } : picked
}

const savedDiffs: SnippetStorePorts['desk']['savedDiffs'] = {
  countTagged: (tag) => world.desk.diffs.filter((diff) => diff.tags.includes(tag)).length,
  removeTagged: (tag): void => {
    world.desk.diffs = world.desk.diffs.filter((diff) => !diff.tags.includes(tag))
  },
  dropTag: (tag): void => {
    world.desk.diffs = world.desk.diffs.map((diff) => ({
      ...diff,
      tags: diff.tags.filter((kept) => kept !== tag)
    }))
  }
}

// Main's channels and the rest of the window, answering from the script.
const ports = {
  client: {
    exportSnippets: (asked: { bundle: Fields; passphrase: unknown; defaultName: unknown }) => {
      world.main.exported.push(asked)
      return Promise.resolve(ok({ path: '/out/file.diffbrosnip' }))
    },
    importSnippets: () => Promise.resolve(openedAnswer())
  },
  cipher: {
    seal: (text: string, bound: string) =>
      Promise.resolve(
        world.main.isKeyAvailable ? ok(sealText(world.key, text, bound)) : err(LOCKED)
      ),
    open: (box: Fields, bound: string) =>
      Promise.resolve(world.main.isKeyAvailable ? ok(openText(world.key, box, bound)) : err(LOCKED))
  },
  persistence: {
    restore: (): unknown => parsedOrEmpty(localStorage.getItem(KEPT_AS)),
    persist: (_name: string, library: unknown): void => {
      localStorage.setItem(KEPT_AS, JSON.stringify(library))
    }
  },
  desk: {
    detect,
    bindingOf: ({ id, salt, createdAt, isSecret }: Bound): string =>
      isSecret === undefined
        ? snippetBinding(id, salt, createdAt)
        : snippetBindingV2({ id, salt, createdAt, isSecret }),
    pickTextFile: () => Promise.resolve(pickedFile()),
    trustedKeys: () => Promise.resolve(world.main.trusted),
    refusalText: (code: string) => refusalText(code, 'shareErrors.importFailed'),
    markNewRow: (id: string): void => {
      world.desk.newRow = id
    },
    forgetSidebarTag: (tag: string): void => {
      world.desk.sidebarTags = world.desk.sidebarTags.filter((kept) => kept !== tag)
    },
    savedDiffs
  }
} as unknown as SnippetStorePorts

// ── the library ──────────────────────────────────────────────────────────────

interface Draft {
  readonly name?: unknown
  readonly content: string
  readonly language?: string
  readonly tags?: readonly string[]
  readonly tagColors?: Readonly<Record<string, string>>
  readonly isSecret?: boolean
  // The new-row highlight: off for anything the person did not make by hand.
  readonly shouldMark?: boolean
}

interface Change extends Omit<Draft, 'shouldMark' | 'tags'> {
  readonly tags?: readonly string[]
  readonly isContentChanged?: boolean
}

interface LibraryState {
  readonly tags: Record<string, { color: string; rank: number }>
  readonly entries: Entry[]
  readonly pendingExport: unknown
  readonly isImportPending: boolean
  readonly editing: unknown
  readonly pendingFill: unknown
  readonly pendingDelete: unknown
  readonly keyError: string | null
}

interface TagRow {
  readonly name: string
  readonly color: string
  readonly rank: number
  readonly count: number
}

export interface Library {
  readonly main: Main
  state(): LibraryState
  entry(id: string | null): Entry
  // Changes an entry's fields where it is kept, as an older build or a hand
  // on the file would have left them; undefined removes a field.
  alter(id: string | null, fields: Fields): void
  put(entries: readonly Fields[]): void
  // ── readers ──
  hasDiagrams(): boolean
  favorites(): Entry[]
  // Everything that is not starred.
  others(): Entry[]
  tagList(): TagRow[]
  defaultCount(): number
  colorOf(name: string): string | null
  taggedCount(name: string): { snippets: number; diffs: number }
  // ── entries ──
  create(draft: Draft): Promise<string | null>
  update(id: string | null, change: Change): Promise<void>
  load(id: string | null): Promise<string | null>
  loadVersion(id: string | null, index: number): Promise<string | null>
  remove(id: string): void
  toggleFavorite(id: string | null): void
  reorder(group: string, from: number, until: number): void
  setColor(id: string | null, color: string | null): void
  setSecret(id: string | null, isSecret: boolean): Promise<void>
  // ── tags ──
  registerTags(names: readonly unknown[] | null, colors?: object): string[]
  touchTag(name: string): void
  recolorTag(name: string, color: string): void
  renameTag(from: string, into: string): void
  deleteTag(name: string, shouldDeleteEntries?: boolean): void
  // ── the delete confirmation ──
  requestDelete(kind: 'snippet' | 'tag', id: string | null, name: string): void
  confirmDelete(shouldDeleteEntries?: boolean): void
  cancelDelete(): void
  // ── the editor, as other parts of the window open it ──
  startNewSnippetFrom(content: string, language: string): void
  openFromLauncher(id: string): void
  reload(): void
  // ── seeding and files ──
  isSeeded(): Promise<boolean>
  importFromFile(): Promise<{ count: number } | { isCancelled: true } | { refusal: string }>
  fullBundle(): Promise<{ snippets: Fields[]; tags: Fields }>
  restoreBundle(bundle: unknown): Promise<void>
  exportAll(passphrase: string): Promise<Fields>
  exportTag(name: string | null, passphrase: string): Promise<Fields>
  importSnippets(passphrase: string): Promise<Fields>
  // ── the rest of the window ──
  // The row a create just made, which the new-row mark reads.
  newRow(): string | null
  sidebarTags(tags?: string[]): string[]
  saveDiff(name: string, tags: string[]): Promise<void>
  diffs(): { name: string; tags: string[] }[]
  // ── what is kept between launches ──
  keptText(): string | null
  keep(library: unknown): void
  // A fresh window over what was kept.
  reopen(): Library
  // A fresh window over nothing kept, with main as it is.
  openEmpty(): Library
}

type Answer = { ok: true; ['value']: unknown } | { ok: false; error: unknown }

// A file channel's answer, read by meaning.
function fileAnswer(answer: Answer): Fields {
  if (answer.ok) return { ...(answer.value as Fields) }
  const refusal = answer.error as string | { code: string; message: string }
  const code = typeof refusal === 'string' ? refusal : refusal.code
  if (code === 'cancelled') return { isCancelled: true }
  return typeof refusal === 'string' ? { refusal } : { refusal: code, message: refusal.message }
}

function importAnswer(
  answer: Answer
): { count: number } | { isCancelled: true } | { refusal: string } {
  if (answer.ok) return { count: answer.value as number }
  return answer.error === 'cancelled' ? { isCancelled: true } : { refusal: String(answer.error) }
}

function alter(store: SnippetStore, id: string | null, fields: Fields): void {
  const entry = store.entries.find((kept) => kept.id === id) as Record<string, unknown> | undefined
  if (!entry) throw new Error('no such entry')
  for (const [name, next] of Object.entries(fields)) {
    if (next === undefined) Reflect.deleteProperty(entry, name)
    else entry[name] = next
  }
}

function entriesOf(kept: readonly object[]): Entry[] {
  return [...kept] as unknown as Entry[]
}

function readersOf(
  store: SnippetStore
): Pick<Library, 'hasDiagrams' | 'favorites' | 'others'> &
  Pick<Library, 'tagList' | 'defaultCount' | 'colorOf' | 'taggedCount'> {
  return {
    hasDiagrams: () => store.hasDiagrams(),
    favorites: () => entriesOf(store.favorites()),
    others: () => entriesOf(store.others()),
    tagList: () => store.tagList(),
    defaultCount: () => store.defaultCount(),
    colorOf: (name) => store.colorOf(name),
    taggedCount: (name) => store.taggedCount(name)
  }
}

function deskOf(): Pick<Library, 'newRow' | 'sidebarTags' | 'saveDiff' | 'diffs'> {
  return {
    newRow: () => world.desk.newRow,
    sidebarTags: (tags): string[] => {
      if (tags) world.desk.sidebarTags = tags
      return [...world.desk.sidebarTags]
    },
    saveDiff: (name, tags): Promise<void> => {
      world.desk.diffs.push({ name, tags })
      return Promise.resolve()
    },
    diffs: () => world.desk.diffs.map((diff) => ({ ...diff, tags: [...diff.tags] }))
  }
}

function filesOf(
  store: SnippetStore
): Pick<Library, 'isSeeded' | 'importFromFile' | 'fullBundle'> &
  Pick<Library, 'restoreBundle' | 'exportAll' | 'exportTag' | 'importSnippets'> {
  return {
    isSeeded: async () => (await store.seedExamples()).ok,
    importFromFile: async () => importAnswer(await store.importFromFile()),
    fullBundle: () => store.fullBundle() as never,
    restoreBundle: (bundle) => store.restoreBundle(bundle),
    exportAll: async (passphrase) => fileAnswer(await store.exportAll(passphrase)),
    exportTag: async (name, passphrase) => fileAnswer(await store.exportTag(name, passphrase)),
    importSnippets: async (passphrase) => fileAnswer(await store.importSnippets(passphrase))
  }
}

function tagsOf(
  store: SnippetStore
): Pick<Library, 'registerTags' | 'touchTag' | 'recolorTag'> &
  Pick<Library, 'renameTag' | 'deleteTag' | 'requestDelete' | 'confirmDelete' | 'cancelDelete'> {
  return {
    registerTags: (names, colors) => store.registerTags(names, colors),
    touchTag: (name): void => {
      store.touchTag(name)
    },
    recolorTag: (name, color): void => {
      store.recolorTag(name, color)
    },
    renameTag: (from, into): void => {
      store.renameTag(from, into)
    },
    deleteTag: (name, shouldDeleteEntries): void => {
      store.deleteTag(name, shouldDeleteEntries)
    },
    requestDelete: (kind, id, name): void => {
      store.requestDelete(kind, id ?? '', name)
    },
    confirmDelete: (shouldDeleteEntries): void => {
      store.confirmDelete(shouldDeleteEntries)
    },
    cancelDelete: (): void => {
      store.cancelDelete()
    }
  }
}

function entriesActionsOf(
  store: SnippetStore
): Pick<Library, 'create' | 'update' | 'load'> &
  Pick<
    Library,
    'loadVersion' | 'remove' | 'toggleFavorite' | 'reorder' | 'setColor' | 'setSecret'
  > {
  return {
    create: (draft) => store.create(draft as never),
    update: (id, change) => store.update(id, change as never),
    load: (id) => store.load(id),
    loadVersion: (id, index) => store.loadVersion(id, index),
    remove: (id): void => {
      store.remove(id)
    },
    toggleFavorite: (id): void => {
      store.toggleFavorite(id)
    },
    reorder: (group, from, until): void => {
      store.reorder(group, from, until)
    },
    setColor: (id, color): void => {
      store.setSnippetColor(id, color)
    },
    setSecret: async (id, isSecret): Promise<void> => store.setSnippetSecret(id, isSecret)
  }
}

function stateOf(store: SnippetStore): LibraryState {
  return {
    tags: { ...store.tags },
    entries: entriesOf(store.entries),
    pendingExport: store.pendingExport,
    isImportPending: store.isImportPending,
    editing: store.editingSnippet,
    pendingFill: store.pendingFill,
    pendingDelete: store.pendingDelete,
    keyError: store.keyError
  }
}

function libraryOver(store: SnippetStore): Library {
  return {
    main: world.main,
    ...readersOf(store),
    ...entriesActionsOf(store),
    ...tagsOf(store),
    ...filesOf(store),
    ...deskOf(),
    state: () => stateOf(store),
    entry: (id): Entry => {
      const found = entriesOf(store.entries).find((kept) => kept.id === id)
      if (!found) throw new Error('no such entry')
      return found
    },
    alter: (id, fields): void => {
      alter(store, id, fields)
    },
    put: (entries): void => {
      Object.assign(store, { entries })
    },
    startNewSnippetFrom: (content, language): void => {
      store.startNewSnippetFrom(content, language)
    },
    openFromLauncher: (id): void => {
      store.openFromLauncher(id)
    },
    reload: (): void => {
      store.reload()
    },
    keptText: () => localStorage.getItem(KEPT_AS),
    keep: (library): void => {
      localStorage.setItem(KEPT_AS, JSON.stringify(library))
    },
    reopen: (): Library => openWindow(),
    openEmpty: (): Library => {
      localStorage.clear()
      return openWindow()
    }
  }
}

function openWindow(): Library {
  setActivePinia(createPinia())
  return libraryOver(createSnippetStore(ports)())
}

// The store of the window that is open, for the composables' suites.
export function openStore(): SnippetStore {
  return createSnippetStore(ports)()
}

// A fresh window over an empty profile: main sealing with a key of its own,
// its dialogs closed.
export function openLibrary(kept?: unknown): Library {
  localStorage.clear()
  Object.assign(world, { key: randomBytes(32), main: newMain(), desk: newDesk() })
  if (kept !== undefined) localStorage.setItem(KEPT_AS, JSON.stringify(kept))
  return openWindow()
}
