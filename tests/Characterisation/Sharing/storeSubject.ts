// The one file that knows where the window's share store lives: the dialogs
// it opens, the keys it offers and trusts, and what it tells the person. The
// suites beside it are frozen through the conversion; only these bindings
// move.
//
// Main is a script that answers by meaning; the diff on screen, the vault,
// the mail composer and the sidebar are stand-ins that record.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { useShareStore } from '../../../src/renderer/src/features/share/index.js'

type Fields = Readonly<Record<string, unknown>>

// What main answers: what it told, why it refused, that the dialog was
// closed, or that the call itself failed.
export type Answer =
  | { readonly told: Fields }
  | { readonly refusal: string }
  | { readonly isClosed: true }
  | { readonly isFaulty: true }

export interface Main {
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

export interface Desk {
  readonly notices: string[]
  canSave: boolean
  hasActive: boolean
  isSaveDialogOpen: boolean
  savedMarks: number
  readonly restored: unknown[]
  // The sidebar: which panel was asked for, and whether it was collapsed.
  readonly sidebar: [string, unknown][]
  // Every email composed, and what the composer answers.
  readonly composed: Fields[]
  composeOutcome: string
  shouldReveal: boolean
}

export interface Vault {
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
  sidebar: [],
  composed: [],
  composeOutcome: 'opened',
  shouldReveal: true
})

const newVault = (): Vault => ({ asked: [], answers: {} })

const world = { main: newMain(), desk: newDesk(), vault: newVault() }

// ── the stand-ins ────────────────────────────────────────────────────────────

vi.mock('../../../src/renderer/src/stores/diffStore.js', () => ({
  useDiffStore: (): unknown => ({
    showNotice: (text: string): void => void world.desk.notices.push(text),
    get canSave(): boolean {
      return world.desk.canSave
    },
    get hasActive(): boolean {
      return world.desk.hasActive
    },
    set showSaveDialog(isOpen: boolean) {
      world.desk.isSaveDialogOpen = isOpen
    },
    markSaved: (): void => {
      world.desk.savedMarks += 1
    },
    restore: (payload: unknown): void => void world.desk.restored.push(payload)
  })
}))

vi.mock('../../../src/renderer/src/stores/settingsStore.js', () => ({
  useSettingsStore: (): unknown => ({
    setSidebarPanel: (panel: unknown): void => void world.desk.sidebar.push(['panel', panel]),
    setSidebarCollapsed: (isCollapsed: unknown): void =>
      void world.desk.sidebar.push(['collapsed', isCollapsed])
  })
}))

vi.mock('../../../src/App/Renderer/useEmailStore', () => ({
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

function vaultStandIn(): Fields {
  const asks = [...VAULT_ASKS, ...VAULT_ASKS_MORE]
  return Object.fromEntries(asks.map((name) => [name, vaultAsk(name)]))
}

vi.mock('../../../src/App/Renderer/useVaultStore', () => ({
  useVaultStore: (): unknown => vaultStandIn()
}))

// ── main, as the legacy bridge answers ───────────────────────────────────────

function legacyAnswer(answer: Answer): Promise<Fields> {
  if ('isFaulty' in answer) return Promise.reject(new Error('ipc'))
  if ('told' in answer) return Promise.resolve({ ok: true, ...answer.told })
  return Promise.resolve('refusal' in answer ? { error: answer.refusal } : { canceled: true })
}

type Asking = Exclude<keyof Main, 'trustedKeys' | 'whileSending' | 'asked'>

function askMain(name: Asking, ...given: unknown[]): Promise<Fields> {
  world.main.asked.push([name, ...given])
  return legacyAnswer(world.main[name])
}

function installBridge(): void {
  const bridge: Record<string, (...given: never[]) => Promise<unknown>> = {
    exportPublicKey: (label: unknown) => askMain('exportKey', label),
    copyPublicKey: (label: unknown) => askMain('copyKey', label),
    emailKey: ({ label, reveal }: Fields) => askMain('emailKey', { label, shouldReveal: reveal }),
    readKeyFile: (path: unknown) => askMain('readKeyFile', path),
    peekClipboardKey: () => askMain('clipboardKey'),
    addTrustedKey: () => askMain('pickKey'),
    addTrustedKeyNamed: (key: unknown, label: unknown) => {
      structuredClone(key)
      return askMain('trustKey', key, label)
    },
    lanSend: ({ fps, ...sent }: Fields) => {
      structuredClone(sent)
      world.main.whileSending?.()
      return askMain('lanSend', { ...sent, fingerprints: fps })
    },
    ['listTrustedKeys']: () => {
      world.main.asked.push(['trustedKeys'])
      return Promise.resolve(world.main.trustedKeys)
    }
  }
  Object.assign(window, { api: bridge })
}

// ── the store, by meaning ────────────────────────────────────────────────────

export interface SendFailure {
  readonly names: string[]
  readonly fingerprints: string[]
  readonly isSnippet: boolean
  readonly draft: unknown
  readonly entryId: unknown
}

export interface State {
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

const LEGACY_FIELDS: Record<keyof State, string> = {
  isSavingToShare: 'saveThenShare',
  entryId: 'shareEntryId',
  draft: 'shareDraft',
  snippet: 'shareSnippet',
  pendingKey: 'pendingTrustedKey',
  pendingRemoval: 'pendingUntrust',
  lastAdded: 'lastAddedTrustedFp',
  trusted: 'trusted',
  isTrustedOpen: 'showTrustedKeysDialog',
  isKeyDialogOpen: 'showShareKeyDialog',
  isRotateOpen: 'showRotateKeyDialog',
  isSending: 'sending',
  sendFailure: 'sendFailure'
}

function failureOf(kept: Fields | null): SendFailure | null {
  if (kept === null) return null
  const { names, fps, snippet, draft, entryId } = kept
  return {
    names: names as string[],
    fingerprints: fps as string[],
    isSnippet: snippet as boolean,
    draft,
    entryId
  }
}

type Legacy = ReturnType<typeof useShareStore> & Record<string, unknown>

function stateOf(store: Legacy): State {
  const read = Object.entries(LEGACY_FIELDS).map(([name, field]) => [name, store[field]])
  const state = Object.fromEntries(read) as unknown as State
  return { ...state, sendFailure: failureOf(store.sendFailure) }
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

type Call = (...given: unknown[]) => unknown

function actionOf(store: Legacy, name: string): Call {
  const action = store[name] as Call
  return (...given) => action.apply(store, given)
}

function keyActions(
  store: Legacy
): Pick<Store, 'exportKey' | 'copyKey' | 'emailKey'> &
  Pick<Store, 'receiveDroppedKey' | 'pasteKey' | 'addKey' | 'confirmKey' | 'cancelKey'> &
  Pick<Store, 'isKeyNameNoticed' | 'noticeBadEmail' | 'refreshTrusted' | 'openKeysPanel'> {
  const run = (name: string): Call => actionOf(store, name)
  return {
    exportKey: (label) => run('runExportKey')(label) as Promise<void>,
    copyKey: (label) => run('runCopyKey')(label) as Promise<void>,
    emailKey: (label) => run('runEmailKey')(label) as Promise<void>,
    receiveDroppedKey: (path) => run('receiveDroppedKey')(path) as Promise<void>,
    pasteKey: () => run('pasteTrustedKey')() as Promise<void>,
    addKey: (isPeekSkipped) =>
      (isPeekSkipped === undefined
        ? run('addTrustedKey')()
        : run('addTrustedKey')({ skipPeek: isPeekSkipped })) as Promise<void>,
    confirmKey: (label) => run('confirmTrustedKey')(label) as Promise<void>,
    cancelKey: (): void => void run('cancelTrustedKey')(),
    isKeyNameNoticed: (refusal) => run('noticeKeyName')(refusal) as boolean,
    noticeBadEmail: (): void => void run('noticeBadEmail')(),
    refreshTrusted: () => run('refreshTrusted')() as Promise<void>,
    openKeysPanel: (): void => void run('openKeysPanel')()
  }
}

function shareActions(
  store: Legacy
): Omit<Store, keyof ReturnType<typeof keyActions> | 'state' | 'put'> {
  const run = (name: string): Call => actionOf(store, name)
  return {
    shareCurrent: (): void => void run('shareCurrent')(),
    shareEntry: (id): void => void run('shareEntry')(id),
    beginDraft: (draft): void => void run('beginShareDraft')(draft),
    shareSnippet: (snippet): void => void run('openSnippetShare')(snippet),
    dismiss: (): void => void run('dismissShare')(),
    shareTo: (fingerprints) => run('shareTo')(fingerprints) as Promise<void>,
    emailTo: (fingerprints, picked) =>
      (picked === undefined
        ? run('emailTo')(fingerprints)
        : run('emailTo')(fingerprints, picked)) as Promise<void>,
    sendTo: (fingerprints) => run('sendTo')(fingerprints) as Promise<void>,
    createFileAfterFailure: () => run('createFileAfterFailure')() as Promise<void>,
    closeSendFailure: (): void => void run('closeSendFailure')(),
    importShared: () => run('importShared')() as Promise<void>,
    receiveDroppedDiff: (path) => run('receiveDroppedSharedDiff')(path) as Promise<void>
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
  const store = useShareStore() as Legacy
  return {
    store: {
      state: () => stateOf(store),
      put: (change): void => {
        for (const [name, kept] of Object.entries(change)) {
          store[LEGACY_FIELDS[name as keyof State]] = kept
        }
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
