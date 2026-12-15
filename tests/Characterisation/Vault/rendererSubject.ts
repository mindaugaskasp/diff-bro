// The one file that knows where the window's side of the vault lives: the
// saved diffs it lists, seals, opens, orders and shares. The suites beside it
// were frozen through the conversion; only these bindings moved. The store is
// reached the way the app reaches it: through its bindings in App/Renderer.
//
// Main is a script: a real cipher under a key that can be made unavailable,
// the store file in memory, and Sharing's file dialogs as stand-ins. The tag
// registry, the tabs and the new-row mark are stand-ins that record.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { useVaultStore } from '../../../src/App/RendererProcess/Vault/useVaultStore'
import { diffFormatTag as moduleDiffFormatTag } from '../../../src/Modules/Vault/Domain/diffFormatTag'
import type { SavedDiff } from '../../../src/Modules/Vault/Domain/SavedDiff'
import { savedDiffsFrom } from '../../../src/Modules/Vault/Domain/savedDiffsFrom'
import { TTL_OPTIONS } from '../../../src/Modules/Vault/Domain/ttlOptions'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { t } from '../../../src/Shared/Ui/Locale/t'

type Fields = Readonly<Record<string, unknown>>

// ── what the suite scripts ───────────────────────────────────────────────────

interface Main {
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

interface Desk {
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

vi.mock('../../../src/App/RendererProcess/Snippets/useSnippetStore', () => ({
  useSnippetStore: (): Fields => ({
    registerTags: (tags: unknown, colors?: unknown): string[] => {
      world.desk.registered.push({ tags, colors: colors ?? null })
      return cleanTags(tags)
    }
  })
}))

vi.mock('../../../src/App/RendererProcess/Tabs/useTabsStore', () => ({
  useTabsStore: (): Fields => ({
    forgetEntry: (id: string): void => {
      world.desk.forgotten.push(id)
    }
  })
}))

vi.mock('../../../src/App/RendererProcess/Window/useUiStore', () => ({
  useUiStore: (): Fields => ({
    markNewRow: (id: string, kind: string): void => {
      world.desk.marked.push([id, kind])
    }
  })
}))

const KEY_UNAVAILABLE = { ok: false, error: 'vault-key-unavailable' }
const main = (): Main => world.main
const told = (answer: unknown): Promise<unknown> =>
  Promise.resolve(main().isKeyAvailable ? { ok: true, value: answer } : KEY_UNAVAILABLE)

// A refusal Sharing gave no reason for.
const UNSAID = 'unsaid'

// What the suite scripts for Sharing, as its channels answer: what was told
// under ok, a closed dialog as a refusal of its own, and a reason as the code.
function channelAnswer(
  scripted: Fields,
  refusalOf: (code: string, who: Fields) => unknown
): Fields {
  const { ok: isTold, error, canceled: isClosed, ...rest } = scripted
  if (isTold === true) return { ok: true, value: rest }
  const code = isClosed === true ? 'cancelled' : typeof error === 'string' ? error : UNSAID
  return { ok: false, error: refusalOf(code, rest) }
}

const openedAnswer = (scripted: Fields): Fields =>
  channelAnswer(scripted, (code, who) => ({ code, ...who }))

// The store's answer, back in the words the suite scripts Sharing with.
const scriptedWords = (answer: Fields): Fields =>
  answer['error'] === UNSAID ? { ok: false } : answer

function installMain(): void {
  Object.assign(window, {
    api: {
      sealText: ({ plaintext, aad }: { plaintext: string; aad: string }): Promise<unknown> =>
        told(sealText(main().key, plaintext, aad)),
      openText: ({ box, aad }: { box: Fields; aad: string }): Promise<unknown> =>
        told(openText(main().key, box, aad)),
      storeLoad: (name: string): string | null => main().stored.get(name) ?? null,
      storeSave: (name: string, contents: string): void => void main().stored.set(name, contents),
      exportDiff: ({ entry, fingerprints }: Fields): Promise<unknown> => {
        main().exported.push({ sealable: entry as Fields, fps: fingerprints })
        return Promise.resolve(channelAnswer(main().exportAnswer, (code) => code))
      },
      importDiff: (): Promise<unknown> => Promise.resolve(openedAnswer(main().importAnswer)),
      importDiffAt: ({ path }: { path: string }): Promise<unknown> => {
        main().importedPaths.push(path)
        return Promise.resolve(openedAnswer(main().importAnswer))
      }
    }
  })
}

// ── small rules ──────────────────────────────────────────────────────────────

// What a saved diff with no name is called.
export const UNTITLED: string = t('vaultNotices.untitledDiff')

// How long a saved diff may be kept for, as the save dialog offers it.
export function ttlOptions(): { label: string; hours: number }[] {
  return TTL_OPTIONS.map(({ label, hours }) => ({ label, hours }))
}

// The format a row's icon is drawn from: the compared files' extension.
export function diffFormatTag(payload: unknown): string | null {
  return moduleDiffFormatTag(payload)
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

function entryOf(kept: SavedDiff): Entry {
  const { id, name, createdAt, expiresAt, from, order, format, tags, sharedTo } = kept
  return {
    id,
    name,
    createdAt,
    expiresAt,
    from,
    order,
    format,
    isFavorite: kept.favorite,
    tags: [...tags],
    sharedTo: sharedTo.map((record) => ({ ...record }))
  }
}

const entriesOf = (kept: readonly SavedDiff[]): Entry[] => kept.map(entryOf)

function parsedText(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}

// What a store file's text is read as: its entries, each made safe to show.
export function entriesFrom(text: string | null): Entry[] {
  return entriesOf(savedDiffsFrom(parsedText(text), UNTITLED))
}

type Group = 'favoritesOwn' | 'ownActive' | 'importedFavorites' | 'importedOthers'

interface Draft {
  readonly name: string
  readonly ttlHours: number | null
  readonly snapshot: Fields
  readonly tags?: string[]
}

interface Received {
  readonly name: string
  readonly payload: Fields
  readonly createdAt: number
  readonly expiresAt: number | null
  readonly from: string | null
  readonly tags?: string[]
}

// ── the store ────────────────────────────────────────────────────────────────

interface VaultStore {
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

function viewOf(store: ReturnType<typeof useVaultStore>): VaultStore {
  return {
    entries: () => entriesOf(store.entries),
    persistedEntries: () =>
      (JSON.parse(world.main.stored.get('vault') ?? '{"entries":[]}') as { entries: Fields[] })
        .entries,
    now: () => store.now,
    keyError: () => store.keyError,
    activeEntries: () => entriesOf(store.activeDiffs()),
    receivedEntries: () => entriesOf(store.receivedDiffs()),
    group: (name) => entriesOf(store[name]()),
    sharedWith: (fingerprint) => store.sharedWith(fingerprint),
    reload: (): void => {
      store.reload()
    },
    tick: (): void => {
      store.tick()
    },
    save: (...given) => store.save(...given),
    update: (id, { name, ttlHours, snapshot, tags }) =>
      store.update(id, { name, ttlHours, payload: snapshot, tags }),
    addShared: (received) => store.receive(received),
    reorder: (group, fromIndex, toIndex) => store.reorder(group, fromIndex, toIndex),
    setTags: (id, tags, colors): void => {
      store.setTags(id, tags, colors)
    },
    rename: (id, name): void => {
      store.rename(id, name)
    },
    requestRetag: (id): void => {
      store.requestRetag(id)
    },
    cancelRetag: (): void => {
      store.cancelRetag()
    },
    pendingRetag: () => store.pendingRetag && { ...store.pendingRetag },
    requestDelete: (id, name): void => {
      store.requestDelete(id, name)
    },
    confirmDelete: (): void => {
      store.confirmDelete()
    },
    cancelDelete: (): void => {
      store.cancelDelete()
    },
    pendingDelete: () => store.pendingDelete && { ...store.pendingDelete },
    entryForShare: (id) => store.entryForShare(id),
    draftEntry: (draft) => store.draftEntry(draft),
    share: (id, fps) => store.share(id, fps),
    shareDraft: (draft, fps) => store.shareDraft(draft, fps),
    isShareTwinSaved: async (draft, fps) => (await store.saveShareTwin(draft, fps)) !== null,
    importShared: async () => scriptedWords(await store.importShared()),
    importSharedFromPath: async (path) => scriptedWords(await store.importSharedFromPath(path)),
    load: (id) => store.load(id),
    fullBundle: () => store.fullBundle(),
    restoreBundle: (bundle) => store.restoreBundle(bundle),
    recordShare: (id, fps): void => {
      store.recordShare(id, fps)
    },
    remove: (id): void => {
      store.remove(id)
    },
    toggleFavorite: (id): void => {
      store.toggleFavorite(id)
    },
    amend: (id, change): void => {
      const entry = store.entries.find((kept) => kept.id === id)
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
  return viewOf(useVaultStore())
}

// A fresh window: main as scripted, with the vault's file as given.
export function openWorld(vaultText?: string): World {
  world.main = newMain()
  world.desk = newDesk()
  if (vaultText !== undefined) world.main.stored.set('vault', vaultText)
  installMain()
  return { main: world.main, desk: world.desk, store: openStore(), secondWindow: openStore }
}
