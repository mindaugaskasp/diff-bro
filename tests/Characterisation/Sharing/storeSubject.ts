// The one file that knows where the window's share store lives: the dialogs
// it opens, the keys it offers and trusts, and what it tells the person. The
// suites beside it are frozen through the conversion; only these bindings
// move.
//
// Main is a script that answers by meaning; the diff on screen, the vault,
// the mail composer and the sidebar are stand-ins that record.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { useShareStore } from '../../../src/App/RendererProcess/Sharing/useShareStore'
import type { Result } from '../../../src/Shared/Kernel/Result'
import { keyNameNotice } from '../../../src/Modules/Sharing/Domain/KeyName/keyNameNotice'

type Fields = Readonly<Record<string, unknown>>

// What main answers: what it told, why it refused, that the dialog was
// closed, or that the call itself failed.
type Answer =
  | { readonly told: Fields }
  | { readonly refusal: string }
  | { readonly isClosed: true }
  | { readonly isFaulty: true }

interface Main {
  exportKey: Answer
  copyKey: Answer
  emailKey: Answer
  readKeyFile: Answer
  clipboardKey: Answer
  pickKey: Answer
  trustKey: Answer
  lanSend: Answer
  // The rows main lists, or null where it lists none.
  trustedKeys: Fields[] | null
  // Runs while a send is on its way.
  whileSending: (() => void) | null
  // Every ask, by its neutral name.
  readonly asked: [string, ...unknown[]][]
}

interface Desk {
  readonly notices: string[]
  canSave: boolean
  hasActive: boolean
  isSaveDialogOpen: boolean
  savedMarks: number
  readonly restored: unknown[]
  readonly openedAs: unknown[]
  // The sidebar: which panel was asked for, and whether it was collapsed.
  readonly sidebar: [string, unknown][]
  // Every email composed, and what the composer answers.
  readonly composed: Fields[]
  composeOutcome: string
  shouldReveal: boolean
}

interface Vault {
  readonly asked: [string, ...unknown[]][]
  // What each ask answers, by its name.
  readonly answers: Record<string, unknown>
}

const CLOSED: Answer = { isClosed: true }

const newMain = (): Main => ({
  exportKey: CLOSED,
  copyKey: CLOSED,
  emailKey: CLOSED,
  readKeyFile: CLOSED,
  clipboardKey: { refusal: 'no-key' },
  pickKey: CLOSED,
  trustKey: CLOSED,
  lanSend: { told: { sent: [], failed: [] } },
  trustedKeys: [],
  whileSending: null,
  asked: []
})

const newDesk = (): Desk => ({
  notices: [],
  canSave: true,
  hasActive: false,
  isSaveDialogOpen: false,
  savedMarks: 0,
  restored: [],
  openedAs: [],
  sidebar: [],
  composed: [],
  composeOutcome: 'opened',
  shouldReveal: true
})

const newVault = (): Vault => ({ asked: [], answers: {} })

const world = { main: newMain(), desk: newDesk(), vault: newVault() }

// ── the stand-ins ────────────────────────────────────────────────────────────

vi.mock('../../../src/App/RendererProcess/Comparison/useDiffStore', () => ({
  useDiffStore: (): unknown => ({
    showNotice: (text: string): void => void world.desk.notices.push(text),
    canSave(): boolean {
      return world.desk.canSave
    },
    hasActive(): boolean {
      return world.desk.hasActive
    },
    set showSaveDialog(isOpen: boolean) {
      world.desk.isSaveDialogOpen = isOpen
    },
    markSaved: (): void => {
      world.desk.savedMarks += 1
    }
  })
}))

// An arrived diff opens as the saved entry it is, so its tab knows who sent it.
vi.mock('../../../src/App/RendererProcess/Tabs/useTabsStore', () => ({
  useTabsStore: (): unknown => ({
    open: (payload: unknown, asked: unknown): void => {
      world.desk.restored.push(payload)
      world.desk.openedAs.push(asked)
    }
  })
}))

vi.mock('../../../src/App/RendererProcess/Settings/useSettingsStore', () => ({
  useSettingsStore: (): unknown => ({
    setSidebarPanel: (panel: unknown): void => void world.desk.sidebar.push(['panel', panel]),
    setSidebarCollapsed: (isCollapsed: unknown): void =>
      void world.desk.sidebar.push(['collapsed', isCollapsed])
  })
}))

vi.mock('../../../src/App/RendererProcess/Mail/useEmailStore', () => ({
  useEmailStore: (): unknown => ({
    get shouldRevealAfterCreate(): boolean {
      return world.desk.shouldReveal
    },
    compose: (composing: Fields): string => {
      world.desk.composed.push(composing)
      return world.desk.composeOutcome
    }
  })
}))

const VAULT_ASKS = ['draftEntry', 'entryForShare', 'saveShareTwin', 'recordShare', 'shareDraft']
const VAULT_ASKS_MORE = ['share', 'importShared', 'importSharedFromPath', 'load']

const vaultAsk =
  (name: string) =>
  (...given: unknown[]): unknown => {
    world.vault.asked.push([name, ...given])
    return world.vault.answers[name]
  }

const ENTRIES = [{ id: 'in-1', name: 'notes' }]

function vaultStandIn(): Fields {
  const asks = [...VAULT_ASKS, ...VAULT_ASKS_MORE]
  return { ...Object.fromEntries(asks.map((name) => [name, vaultAsk(name)])), entries: ENTRIES }
}

vi.mock('../../../src/App/RendererProcess/Vault/useVaultStore', () => ({
  useVaultStore: (): unknown => vaultStandIn()
}))

// ── main, as the bridge answers ──────────────────────────────────────────────

type Told = Result<Fields, string>

// A channel's answer: a closed dialog is its own refusal.
function channelAnswer(answer: Answer): Promise<Told> {
  if ('isFaulty' in answer) return Promise.reject(new Error('ipc'))
  if ('told' in answer) return Promise.resolve({ ok: true, value: answer.told })
  return Promise.resolve({ ok: false, error: 'refusal' in answer ? answer.refusal : 'cancelled' })
}

// The key hand-off still answers in the legacy shape.
function legacyAnswer(answer: Answer): Promise<Fields> {
  if ('isFaulty' in answer) return Promise.reject(new Error('ipc'))
  if ('told' in answer) return Promise.resolve({ ok: true, ...answer.told })
  return Promise.resolve('refusal' in answer ? { error: answer.refusal } : { canceled: true })
}

type Asking = Exclude<keyof Main, 'trustedKeys' | 'whileSending' | 'asked'>

function askMain(name: Asking, ...given: unknown[]): Promise<Told> {
  world.main.asked.push([name, ...given])
  return channelAnswer(world.main[name])
}

// An offer always says who vouches for the key: no one is null.
function askForOffer(name: Asking, ...given: unknown[]): Promise<Told> {
  const answer = world.main[name]
  world.main.asked.push([name, ...given])
  return channelAnswer('told' in answer ? { told: { vouchedBy: null, ...answer.told } } : answer)
}

function installBridge(): void {
  const bridge: Record<string, (...given: never[]) => Promise<unknown>> = {
    exportKey: ({ label }: Fields) => askMain('exportKey', label),
    copyKey: ({ label }: Fields) => askMain('copyKey', label),
    emailKey: ({ label, reveal }: Fields) => {
      world.main.asked.push(['emailKey', { label, shouldReveal: reveal }])
      return legacyAnswer(world.main.emailKey)
    },
    readKeyFile: ({ path }: Fields) => askForOffer('readKeyFile', path),
    peekClipboardKey: () => askForOffer('clipboardKey'),
    pickKeyFile: () => askForOffer('pickKey'),
    trustKey: ({ key, label }: Fields) => {
      structuredClone(key)
      return askMain('trustKey', key, label)
    },
    sendToPeers: ({ fps, ...sent }: Fields) => {
      structuredClone(sent)
      world.main.whileSending?.()
      return askMain('lanSend', { ...sent, fingerprints: fps })
    },
    trustedKeys: () => {
      world.main.asked.push(['trustedKeys'])
      const rows = world.main.trustedKeys
      return Promise.resolve(
        rows === null ? { ok: false, error: 'none' } : { ok: true, value: rows }
      )
    }
  }
  Object.assign(window, { api: bridge })
}

// ── the store, by meaning ────────────────────────────────────────────────────

interface SendFailure {
  readonly names: string[]
  readonly fingerprints: string[]
  readonly isSnippet: boolean
  readonly draft: unknown
  readonly entryId: unknown
}

interface State {
  // The save dialog is open on the way to the recipient picker.
  isSavingToShare: boolean
  entryId: string | null
  draft: Fields | null
  snippet: Fields | null
  // A key read and offered, waiting for its name.
  pendingKey: Fields | null
  pendingRemoval: Fields | null
  lastAdded: string | null
  trusted: Fields[]
  isTrustedOpen: boolean
  isKeyDialogOpen: boolean
  isRotateOpen: boolean
  isSending: boolean
  sendFailure: SendFailure | null
}

type Bound = ReturnType<typeof useShareStore>

const STATE_FIELDS = [
  'isSavingToShare',
  'entryId',
  'draft',
  'snippet',
  'pendingKey',
  'pendingRemoval',
  'lastAdded',
  'trusted',
  'isTrustedOpen',
  'isKeyDialogOpen',
  'isRotateOpen',
  'isSending',
  'sendFailure'
] as const

function stateOf(store: Bound): State {
  const read = STATE_FIELDS.map((name) => [name, store[name]])
  return JSON.parse(JSON.stringify(Object.fromEntries(read))) as State
}

export interface Store {
  state(): State
  // What a view sets directly.
  put(change: Partial<Omit<State, 'sendFailure'>>): void
  shareCurrent(): void
  shareEntry(id: string): void
  beginDraft(draft: Fields): void
  shareSnippet(snippet: Fields): void
  dismiss(): void
  shareTo(fingerprints: unknown): Promise<void>
  emailTo(fingerprints: unknown, picked?: readonly Fields[]): Promise<void>
  sendTo(fingerprints: readonly unknown[]): Promise<void>
  createFileAfterFailure(): Promise<void>
  closeSendFailure(): void
  importShared(): Promise<void>
  receiveDroppedDiff(path: string): Promise<void>
  exportKey(label: unknown): Promise<void>
  copyKey(label: unknown): Promise<void>
  emailKey(label: unknown): Promise<void>
  receiveDroppedKey(path: string): Promise<void>
  pasteKey(): Promise<void>
  addKey(isPeekSkipped?: boolean): Promise<void>
  confirmKey(label: string): Promise<void>
  cancelKey(): void
  // Whether the refusal was about the key's name, and was said.
  isKeyNameNoticed(refusal: unknown): boolean
  noticeBadEmail(): void
  refreshTrusted(): Promise<void>
  openKeysPanel(): void
}

type Picked = Parameters<Bound['emailTo']>[1]

function keyActions(
  store: Bound
): Pick<Store, 'exportKey' | 'copyKey' | 'emailKey'> &
  Pick<Store, 'receiveDroppedKey' | 'pasteKey' | 'addKey' | 'confirmKey' | 'cancelKey'> &
  Pick<Store, 'isKeyNameNoticed' | 'noticeBadEmail' | 'refreshTrusted' | 'openKeysPanel'> {
  return {
    exportKey: (label) => store.exportKey(label),
    copyKey: (label) => store.copyKey(label),
    emailKey: (label) => store.emailKey(label),
    receiveDroppedKey: (path) => store.receiveDroppedKey(path),
    pasteKey: () => store.pasteKey(),
    addKey: (isPeekSkipped) =>
      isPeekSkipped === undefined ? store.addKey() : store.addKey(isPeekSkipped),
    confirmKey: (label) => store.confirmKey(label),
    cancelKey: (): void => {
      store.cancelKey()
    },
    isKeyNameNoticed: (refusal): boolean => {
      store.noticeKeyName(refusal)
      return keyNameNotice(refusal) !== null
    },
    noticeBadEmail: (): void => {
      store.noticeBadEmail()
    },
    refreshTrusted: () => store.refreshTrusted(),
    openKeysPanel: (): void => {
      store.openKeysPanel()
    }
  }
}

function shareActions(
  store: Bound
): Omit<Store, keyof ReturnType<typeof keyActions> | 'state' | 'put'> {
  return {
    shareCurrent: (): void => {
      store.shareCurrent()
    },
    shareEntry: (id): void => {
      store.shareEntry(id)
    },
    beginDraft: (draft): void => {
      store.beginDraft(draft)
    },
    shareSnippet: (snippet): void => {
      store.shareSnippet(snippet)
    },
    dismiss: (): void => {
      store.dismiss()
    },
    shareTo: (fingerprints) => store.shareTo(fingerprints),
    emailTo: (fingerprints, picked) =>
      picked === undefined
        ? store.emailTo(fingerprints)
        : store.emailTo(fingerprints, picked as unknown as Picked),
    sendTo: (fingerprints) => store.sendTo(fingerprints),
    createFileAfterFailure: () => store.createFileAfterFailure(),
    closeSendFailure: (): void => {
      store.closeSendFailure()
    },
    importShared: () => store.importShared(),
    receiveDroppedDiff: (path) => store.receiveDroppedDiff(path)
  }
}

export interface World {
  readonly store: Store
  readonly main: Main
  readonly desk: Desk
  readonly vault: Vault
}

// A fresh window: nothing shared, nothing trusted, nothing on screen.
export function openWorld(): World {
  Object.assign(world, { main: newMain(), desk: newDesk(), vault: newVault() })
  installBridge()
  setActivePinia(createPinia())
  const store = useShareStore()
  return {
    store: {
      state: () => stateOf(store),
      put: (change): void => {
        store.$patch(change as Parameters<Bound['$patch']>[0])
      },
      ...shareActions(store),
      ...keyActions(store)
    },
    main: world.main,
    desk: world.desk,
    vault: world.vault
  }
}

// What the composer was handed for one email: who it shows, and what runs
// once the file is written.
export function composedEmail(composed: Fields | undefined): {
  shown: Fields[]
  sealed: () => Promise<unknown>
} {
  return {
    shown: composed?.['to'] as Fields[],
    sealed: composed?.['onSealed'] as () => Promise<unknown>
  }
}
