// The one file that knows where the window's side of the vault lives: the
// saved diffs it lists, seals, opens, orders and shares. The suites beside it
// are frozen through the conversion; only these bindings move.
//
// Main is a script: a real cipher under a key that can be made unavailable,
// the store file in memory, and Sharing's file dialogs as stand-ins. The tag
// registry, the tabs and the new-row mark are stand-ins that record.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { t } from '../../../src/Shared/Ui/t'
import {
  TTL_OPTIONS as LEGACY_TTL_OPTIONS,
  useVaultStore
} from '../../../src/renderer/src/stores/vaultStore.js'
import * as legacyEntries from '../../../src/renderer/src/utils/vaultEntries.js'

type Fields = Readonly<Record<string, unknown>>

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// ── what the suite scripts ───────────────────────────────────────────────────

export interface Main {
  // A locked keychain: nothing seals or opens, and nothing may be purged.
  isKeyAvailable: boolean
  readonly key: Uint8Array
  // The window's named stores, as their files' text.
  readonly stored: Map<string, string>
  // Every sealed file Sharing was asked to write: what, and for whom.
  readonly exported: { sealable: Fields; fps: unknown }[]
  // What Sharing answers an export and an import with.
  exportAnswer: Fields
  importAnswer: Fields
  readonly importedPaths: string[]
}

export interface Desk {
  // Every ask of the tag registry: the tags, and the colours picked for them.
  readonly registered: { tags: unknown; colors: unknown }[]
  // Saved diffs the tabs were told are gone.
  readonly forgotten: string[]
  // Rows marked as just made: the id, and which list it is in.
  readonly marked: [string, string][]
}

const world: { main: Main; desk: Desk } = { main: newMain(), desk: newDesk() }

function newMain(): Main {
  return {
    isKeyAvailable: true,
    key: randomBytes(32),
    stored: new Map(),
    exported: [],
    exportAnswer: { ok: true, path: '/sealed.diffbro' },
    importAnswer: { error: 'cancelled' },
    importedPaths: []
  }
}

function newDesk(): Desk {
  return { registered: [], forgotten: [], marked: [] }
}

// The registry cleans what it is given: lower case, no repeats, text only.
function cleanTags(tags: unknown): string[] {
  const texts = Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : []
  return Array.from(new Set(texts.map((tag) => tag.trim().toLowerCase()))).filter(Boolean)
}

vi.mock('../../../src/renderer/src/stores/snippetStore.js', () => ({
  useSnippetStore: (): Fields => ({
    registerTags: (tags: unknown, colors?: unknown): string[] => {
      world.desk.registered.push({ tags, colors: colors ?? null })
      return cleanTags(tags)
    }
  })
}))

vi.mock('../../../src/renderer/src/stores/tabsStore.js', () => ({
  useTabsStore: (): Fields => ({
    forgetEntry: (id: string): void => {
      world.desk.forgotten.push(id)
    }
  })
}))

vi.mock('../../../src/renderer/src/stores/uiStore.js', () => ({
  useUiStore: (): Fields => ({
    markNewRow: (id: string, kind: string): void => {
      world.desk.marked.push([id, kind])
    }
  })
}))

const KEY_UNAVAILABLE = { error: 'vault-key-unavailable' }

const main = (): Main => world.main

function installMain(): void {
  Object.assign(window, {
    api: {
      vaultEncrypt: (plaintext: string, aad: string): Promise<unknown> =>
        Promise.resolve(
          main().isKeyAvailable ? sealText(main().key, plaintext, aad) : KEY_UNAVAILABLE
        ),
      vaultDecrypt: (box: Fields, aad: string): Promise<unknown> =>
        Promise.resolve(main().isKeyAvailable ? openText(main().key, box, aad) : KEY_UNAVAILABLE),
      storeLoad: (name: string): string | null => main().stored.get(name) ?? null,
      storeSave: (name: string, contents: string): void => void main().stored.set(name, contents),
      shareExport: (sealable: Fields, fps: unknown): Promise<Fields> => {
        main().exported.push({ sealable, fps })
        return Promise.resolve(main().exportAnswer)
      },
      shareImport: (): Promise<Fields> => Promise.resolve(main().importAnswer),
      shareImportPath: (path: string): Promise<Fields> => {
        main().importedPaths.push(path)
        return Promise.resolve(main().importAnswer)
      }
    }
  })
}

// ── small rules ──────────────────────────────────────────────────────────────

// What a saved diff with no name is called.
export const UNTITLED: string = t('vaultNotices.untitledDiff')

// How long a saved diff may be kept for, as the save dialog offers it.
export function ttlOptions(): { label: string; hours: number }[] {
  return LEGACY_TTL_OPTIONS.map(({ label, hours }) => ({ label, hours }))
}

// The format a row's icon is drawn from: the compared files' extension.
export function diffFormatTag(payload: unknown): string | null {
  return ask(legacyEntries.diffFormatTag, payload) as string | null
}

// ── a saved diff, as a list shows it ─────────────────────────────────────────

export interface Entry {
  readonly id: string
  readonly name: string
  readonly createdAt: number
  // Null for a diff that is kept until it is deleted.
  readonly expiresAt: number | null
  // Who sent it, for one that was received.
  readonly from: string | null
  readonly order: number
  readonly format: string | null
  readonly isFavorite: boolean
  readonly tags: string[]
  // Who it was sealed for, and when.
  readonly sharedTo: { fp: string; at: number }[]
}

function entryOf(kept: Fields): Entry {
  const { id, name, createdAt, expiresAt, from, order, format, favorite, tags, sharedTo } = kept
  return {
    ...({ id, name, createdAt, expiresAt, from, order, format } as Entry),
    isFavorite: favorite === true,
    tags: [...((tags ?? []) as string[])],
    sharedTo: ((sharedTo ?? []) as Entry['sharedTo']).map((record) => ({ ...record }))
  }
}

const entriesOf = (kept: unknown): Entry[] => (kept as Fields[]).map(entryOf)

// What a store file's text is read as: its entries, each made safe to show.
export function entriesFrom(text: string | null): Entry[] {
  return entriesOf(ask(legacyEntries.readEntries, text, UNTITLED))
}

export type Group = 'favoritesOwn' | 'ownActive' | 'importedFavorites' | 'importedOthers'

export interface Draft {
  readonly name: string
  readonly ttlHours: number | null
  readonly snapshot: Fields
  readonly tags?: string[]
}

export interface Received {
  readonly name: string
  readonly payload: Fields
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from: string | null
  readonly tags?: string[]
}

// ── the store ────────────────────────────────────────────────────────────────

export interface VaultStore {
  readonly entries: () => Entry[]
  // The store file as it was last written: every entry, under its file names.
  readonly persistedEntries: () => Fields[]
  readonly now: () => number
  // Why the key could not be had, when it could not.
  readonly keyError: () => string | null
  // What has not expired, favourites first.
  readonly activeEntries: () => Entry[]
  readonly receivedEntries: () => Entry[]
  readonly group: (name: Group) => Entry[]
  readonly sharedWith: (fingerprint: string) => { id: string; name: string; at: number }[]
  readonly reload: () => void
  readonly tick: () => void
  // The new diff's id, or null when the key cannot be had. Null hours keeps it.
  readonly save: (
    ...given: [name: string, ttlHours: number | null, payload: Fields, tags?: string[]]
  ) => Promise<string | null>
  readonly update: (id: string, next: Draft) => Promise<string | null>
  readonly addShared: (received: Received) => Promise<string | null>
  // The id of the row that moved, or null.
  readonly reorder: (group: string, fromIndex: number, toIndex: number) => string | null
  readonly setTags: (id: string, tags: string[], colors?: Fields) => void
  readonly rename: (id: string, name: unknown) => void
  readonly requestRetag: (id: string) => void
  readonly cancelRetag: () => void
  readonly pendingRetag: () => Fields | null
  readonly requestDelete: (id: string, name: string) => void
  readonly confirmDelete: () => void
  readonly cancelDelete: () => void
  readonly pendingDelete: () => Fields | null
  // What Sharing seals: null when the diff cannot be read.
  readonly entryForShare: (id: string) => Promise<Fields | null>
  readonly draftEntry: (draft: Draft) => Fields
  readonly share: (id: string, fps: string[]) => Promise<Fields>
  readonly shareDraft: (draft: Draft, fps: string[]) => Promise<Fields>
  // Whether the local twin of a sealed draft could be saved.
  readonly isShareTwinSaved: (draft: Draft, fps: string[]) => Promise<boolean>
  readonly importShared: () => Promise<Fields>
  readonly importSharedFromPath: (path: string) => Promise<Fields>
  // The diff's content, or null when it cannot be had.
  readonly load: (id: string) => Promise<Fields | null>
  readonly fullBundle: () => Promise<Fields>
  readonly restoreBundle: (bundle: unknown) => Promise<void>
  readonly recordShare: (id: string, fps: unknown) => void
  readonly remove: (id: string) => void
  readonly toggleFavorite: (id: string) => void
  // Changes an entry where it is held, as someone editing the file would.
  readonly amend: (id: string, change: Partial<Omit<Entry, 'id'>>) => void
}

function fileNamed({ isFavorite, ...change }: Partial<Entry>): Fields {
  return isFavorite === undefined ? change : { ...change, favorite: isFavorite }
}

function viewOf(store: Record<string, unknown>): VaultStore {
  const run = (name: string, ...given: readonly unknown[]): unknown =>
    (store[name] as (...passed: readonly unknown[]) => unknown).call(store, ...given)
  const held = (): Fields[] => store['entries'] as Fields[]
  return {
    entries: () => entriesOf(held()),
    persistedEntries: () =>
      (JSON.parse(world.main.stored.get('vault') ?? '{"entries":[]}') as { entries: Fields[] })
        .entries,
    now: () => store['now'] as number,
    keyError: () => (store['keyError'] as string | null) ?? null,
    activeEntries: () => entriesOf(store['active']),
    receivedEntries: () => entriesOf(store['importedActive']),
    group: (name) => entriesOf(store[name]),
    sharedWith: (fingerprint) => (store['sharedWith'] as (asked: string) => never[])(fingerprint),
    reload: (): void => void run('reload'),
    tick: (): void => void run('tick'),
    save: (...given) => run('save', ...given) as Promise<string | null>,
    update: (id, { name, ttlHours, snapshot, tags }) =>
      run('update', id, {
        name,
        ttlHours,
        payload: snapshot,
        ...(tags ? { tags } : {})
      }) as Promise<string | null>,
    addShared: (received) => run('addShared', received) as Promise<string | null>,
    reorder: (group, fromIndex, toIndex) =>
      (run('reorder', group, fromIndex, toIndex) as string | undefined) ?? null,
    setTags: (id, tags, colors): void => void run('setTags', id, tags, ...(colors ? [colors] : [])),
    rename: (id, name): void => void run('rename', id, name),
    requestRetag: (id): void => void run('requestRetag', id),
    cancelRetag: (): void => void run('cancelRetag'),
    pendingRetag: () => (store['pendingRetag'] as Fields | null) ?? null,
    requestDelete: (id, name): void => void run('requestDelete', id, name),
    confirmDelete: (): void => void run('confirmDelete'),
    cancelDelete: (): void => void run('cancelDelete'),
    pendingDelete: () => (store['pendingDelete'] as Fields | null) ?? null,
    entryForShare: (id) => run('entryForShare', id) as Promise<Fields | null>,
    draftEntry: (draft) => run('draftEntry', draft) as Fields,
    share: (id, fps) => run('share', id, fps) as Promise<Fields>,
    shareDraft: (draft, fps) => run('shareDraft', draft, fps) as Promise<Fields>,
    isShareTwinSaved: (draft, fps) => run('saveShareTwin', draft, fps) as Promise<boolean>,
    importShared: () => run('importShared') as Promise<Fields>,
    importSharedFromPath: (path) => run('importSharedFromPath', path) as Promise<Fields>,
    load: (id) => run('load', id) as Promise<Fields | null>,
    fullBundle: () => run('fullBundle') as Promise<Fields>,
    restoreBundle: (bundle) => run('restoreBundle', bundle) as Promise<void>,
    recordShare: (id, fps): void => void run('recordShare', id, fps),
    remove: (id): void => void run('remove', id),
    toggleFavorite: (id): void => void run('toggleFavorite', id),
    amend: (id, change): void => {
      const entry = held().find((kept) => kept['id'] === id)
      if (entry) Object.assign(entry, fileNamed(change))
    }
  }
}

export interface World {
  readonly main: Main
  readonly desk: Desk
  readonly store: VaultStore
  // Another window over the same files: it reads what this one wrote.
  readonly secondWindow: () => VaultStore
}

function openStore(): VaultStore {
  setActivePinia(createPinia())
  return viewOf(ask(useVaultStore) as Record<string, unknown>)
}

// A fresh window: main as scripted, with the vault's file as given.
export function openWorld(vaultText?: string): World {
  world.main = newMain()
  world.desk = newDesk()
  if (vaultText !== undefined) world.main.stored.set('vault', vaultText)
  installMain()
  return { main: world.main, desk: world.desk, store: openStore(), secondWindow: openStore }
}
