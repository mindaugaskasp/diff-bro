// The one file that knows where the snippet library's store lives: the
// entries and their tags, sealing and opening through main, the two files a
// library travels in, and what it reaches of the rest of the window. The
// suites beside it are frozen through the conversion; only these bindings
// move.
//
// Main seals with a real key; its dialogs and the snippet file are a script.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { useVaultStore } from '../../../src/App/Renderer/useVaultStore'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import * as legacy from '../../../src/renderer/src/stores/snippetStore.js'
import { useUiStore } from '../../../src/renderer/src/stores/uiStore.js'
import { err } from '../../../src/Shared/Kernel/err'
import { ok } from '../../../src/Shared/Kernel/ok'

type Fields = Readonly<Record<string, unknown>>
type Loose = (...given: readonly unknown[]) => unknown

export const URL_LANGUAGE: string = legacy.URL_LANGUAGE

export interface Entry {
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
export const languageOf = (entry: object): string => (legacy.languageOf as Loose)(entry) as string
export const formatTagFor = (language: unknown, content: string): string | null =>
  (legacy.formatTagFor as Loose)(language, content) as string | null

// ── main, by meaning ─────────────────────────────────────────────────────────

export interface Main {
  // The keychain refuses, so nothing seals or opens.
  isKeyAvailable: boolean
  // What the file picker answers: a file, null when closed, or a refusal.
  picked: { name: string; content: unknown } | { refusal: string } | null
  // What opening a snippet file comes to.
  opened: { bundle: unknown; signer: string | null } | { refusal: string } | null
  trusted: { fingerprint: string; label: string }[]
  readonly exported: { bundle: Fields; passphrase: unknown; defaultName: unknown }[]
}

interface World {
  key: Uint8Array
  main: Main
}

const world: World = { key: randomBytes(32), main: newMain() }

function newMain(): Main {
  return { isKeyAvailable: true, picked: null, opened: null, trusted: [], exported: [] }
}

const LOCKED = { error: 'vault-key-unavailable' }

function openedAnswer(): Fields {
  const { opened } = world.main
  if (opened === null) return { canceled: true }
  return 'refusal' in opened ? { error: opened.refusal } : { ok: true, ...opened }
}

function pickedAnswer(): unknown {
  const { picked } = world.main
  return picked !== null && 'refusal' in picked ? { error: picked.refusal } : picked
}

function installBridge(): void {
  const { main } = world
  const sealBox = (plaintext: string, bound: string): unknown =>
    main.isKeyAvailable ? sealText(world.key, plaintext, bound) : LOCKED
  const openBox = (box: Fields, bound: string): unknown =>
    main.isKeyAvailable ? openText(world.key, box, bound) : LOCKED
  const bridge = {
    ['vaultEncrypt']: (plaintext: string, bound: string): Promise<unknown> =>
      Promise.resolve(sealBox(plaintext, bound)),
    ['vaultDecrypt']: (box: Fields, bound: string): Promise<unknown> =>
      Promise.resolve(openBox(box, bound)),
    sealText: (asked: { plaintext: string; aad: string }): Promise<unknown> =>
      Promise.resolve(
        main.isKeyAvailable ? ok(sealBox(asked.plaintext, asked.aad)) : err('locked')
      ),
    openText: (asked: { box: Fields; aad: string }): Promise<unknown> =>
      Promise.resolve(main.isKeyAvailable ? ok(openBox(asked.box, asked.aad)) : err('locked')),
    openFile: (): Promise<unknown> => Promise.resolve(pickedAnswer()),
    exportSnippets: (
      ...[bundle, passphrase, defaultName]: [Fields, unknown, unknown]
    ): Promise<Fields> => {
      main.exported.push({ bundle, passphrase, defaultName })
      return Promise.resolve({ ok: true, path: '/out/file.diffbrosnip' })
    },
    importSnippets: (): Promise<Fields> => Promise.resolve(openedAnswer()),
    trustedKeys: (): Promise<Fields> => Promise.resolve(ok(main.trusted))
  }
  Object.assign(window, { api: bridge })
}

// ── the library ──────────────────────────────────────────────────────────────

export interface Draft {
  readonly name?: unknown
  readonly content: string
  readonly language?: string
  readonly tags?: readonly string[]
  readonly tagColors?: Readonly<Record<string, string>>
  readonly isSecret?: boolean
  // The new-row highlight: off for anything the person did not make by hand.
  readonly shouldMark?: boolean
}

export interface Change extends Omit<Draft, 'shouldMark' | 'tags'> {
  readonly tags?: readonly string[]
  readonly isContentChanged?: boolean
}

export interface LibraryState {
  readonly tags: Record<string, { color: string; rank: number }>
  readonly entries: Entry[]
  readonly pendingExport: unknown
  readonly isImportPending: boolean
  readonly editing: unknown
  readonly pendingFill: unknown
  readonly pendingDelete: unknown
  readonly keyError: string | null
}

export interface TagRow {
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
  setSecret(id: string | null, isSecret: boolean): void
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

type LegacyStore = ReturnType<typeof legacy.useSnippetStore> & Record<string, unknown>

const KEPT_AS = 'diffbro.snippets'
const DIFF = {
  mode: 'files',
  left: { name: 'a', content: '1' },
  right: { name: 'b', content: '2' }
}

function draftOf(draft: Draft | Change): Fields {
  const { isSecret, ...rest } = draft
  const { shouldMark, isContentChanged, ...kept } = rest as Draft & Change
  return {
    ...kept,
    ...(isSecret === undefined ? {} : { secret: isSecret }),
    ...(shouldMark === undefined ? {} : { marks: shouldMark }),
    ...(isContentChanged === undefined ? {} : { contentChanged: isContentChanged })
  }
}

function fileAnswer(answer: Fields): Fields {
  const { canceled: isClosed, error, message, ...rest } = answer
  if (isClosed === true) return { isCancelled: true }
  if (error !== undefined) return { refusal: error, ...(message === undefined ? {} : { message }) }
  return Object.fromEntries(Object.entries(rest).filter(([name]) => name !== 'ok'))
}

function importAnswer(
  answer: Fields
): { count: number } | { isCancelled: true } | { refusal: string } {
  if (answer['cancelled'] === true) return { isCancelled: true }
  const refusal = answer['error']
  return typeof refusal === 'string' ? { refusal } : { count: Number(answer['count']) }
}

function alter(store: LegacyStore, id: string | null, fields: Fields): void {
  const entry = (store.entries as unknown as Record<string, unknown>[]).find(
    (kept) => kept['id'] === id
  )
  if (!entry) throw new Error('no such entry')
  for (const [name, next] of Object.entries(fields)) {
    if (next === undefined) Reflect.deleteProperty(entry, name)
    else entry[name] = next
  }
}

function readersOf(
  store: LegacyStore
): Pick<Library, 'hasDiagrams' | 'favorites' | 'others'> &
  Pick<Library, 'tagList' | 'defaultCount' | 'colorOf' | 'taggedCount'> {
  return {
    hasDiagrams: () => store.hasDiagrams,
    favorites: () => [...(store.favorites as Entry[])],
    others: () => [...(store.listed as Entry[])],
    tagList: () => [...(store.tagList as TagRow[])],
    defaultCount: () => store.defaultCount,
    colorOf: (name) => (store.colorOf as Loose)(name) as string | null,
    taggedCount: (name) => (store.taggedCount as Loose)(name) as { snippets: number; diffs: number }
  }
}

function libraryOver(store: LegacyStore): Library {
  const run = (name: string, ...given: unknown[]): never =>
    (store[name] as Loose)(...given) as never
  const ask = (name: string, ...given: unknown[]): Promise<never> =>
    Promise.resolve(run(name, ...given))
  const vault = useVaultStore()
  const rows = useUiStore() as unknown as { lastCreatedRowId: string | null; sidebarTags: string[] }
  return {
    main: world.main,
    ...readersOf(store),
    state: () => ({
      tags: { ...(store.tags as LibraryState['tags']) },
      entries: [...(store.entries as unknown as Entry[])],
      pendingExport: store.pendingExport,
      isImportPending: store.pendingImport,
      editing: store.editingSnippet,
      pendingFill: store.pendingFill,
      pendingDelete: store.pendingDelete,
      keyError: store.keyError
    }),
    entry: (id): Entry => {
      const found = (store.entries as unknown as Entry[]).find((kept) => kept.id === id)
      if (!found) throw new Error('no such entry')
      return found
    },
    alter: (id, fields): void => {
      alter(store, id, fields)
    },
    put: (entries): void => {
      Object.assign(store, { entries })
    },
    create: (draft) => ask('add', draftOf(draft)),
    update: (id, change) => ask('update', id, draftOf(change)),
    load: (id) => ask('load', id),
    loadVersion: (id, index) => ask('loadVersion', id, index),
    remove: (id): void => run('remove', id),
    toggleFavorite: (id): void => run('toggleFavorite', id),
    reorder: (group, from, until): void => run('reorder', group, from, until),
    setColor: (id, color): void => run('setSnippetColor', id, color),
    setSecret: (id, isSecret): void => run('setSnippetSecret', id, isSecret),
    registerTags: (names, colors) =>
      colors === undefined ? run('registerTags', names) : run('registerTags', names, colors),
    touchTag: (name): void => run('touchTag', name),
    recolorTag: (name, color): void => run('recolorTag', name, color),
    renameTag: (from, into): void => run('renameTag', from, into),
    deleteTag: (name, shouldDeleteEntries): void =>
      shouldDeleteEntries === undefined
        ? run('deleteTag', name)
        : run('deleteTag', name, { withEntries: shouldDeleteEntries }),
    requestDelete: (kind, id, name): void => run('requestDelete', kind, id, name),
    confirmDelete: (shouldDeleteEntries): void =>
      shouldDeleteEntries === undefined
        ? run('confirmDelete')
        : run('confirmDelete', { withEntries: shouldDeleteEntries }),
    cancelDelete: (): void => run('cancelDelete'),
    startNewSnippetFrom: (content, language): void => run('startNewSnippetFrom', content, language),
    openFromLauncher: (id): void => run('openFromLauncher', id),
    reload: (): void => run('reload'),
    isSeeded: () => ask('seedExamples'),
    importFromFile: async () => importAnswer(await ask('importFromFile')),
    fullBundle: () => ask('fullBundle'),
    restoreBundle: (bundle) => ask('restoreBundle', bundle),
    exportAll: async (passphrase) => fileAnswer(await ask('exportAll', passphrase)),
    exportTag: async (name, passphrase) => fileAnswer(await ask('exportTag', name, passphrase)),
    importSnippets: async (passphrase) => fileAnswer(await ask('importSnippets', passphrase)),
    newRow: () => rows.lastCreatedRowId,
    sidebarTags: (tags): string[] => {
      if (tags) rows.sidebarTags = tags
      return [...rows.sidebarTags]
    },
    saveDiff: async (name, tags): Promise<void> => {
      await vault.save(name, null, DIFF, tags)
    },
    diffs: () => vault.entries.map((kept) => ({ name: kept.name, tags: [...kept.tags] })),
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
  installBridge()
  return libraryOver(legacy.useSnippetStore() as LegacyStore)
}

// A fresh window over an empty profile: main sealing with a key of its own,
// its dialogs closed.
export function openLibrary(kept?: unknown): Library {
  localStorage.clear()
  Object.assign(world, { key: randomBytes(32), main: newMain() })
  if (kept !== undefined) localStorage.setItem(KEPT_AS, JSON.stringify(kept))
  return openWindow()
}
