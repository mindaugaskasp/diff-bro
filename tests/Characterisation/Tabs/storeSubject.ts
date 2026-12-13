// The one file that knows where the open tabs are kept: the store that
// holds them, switches between them, opens and closes them, and keeps
// them between launches. The suites beside it are frozen through the
// conversion; only these bindings move.
//
// The comparison on screen is the app's own store; the vault's key, the
// stored session and the settings are a script.
import { randomBytes } from 'node:crypto'
import { createPinia, setActivePinia } from 'pinia'
import { cameraScroller } from '../../../src/Modules/ImageExport/renderer'
import { useDiffStore } from '../../../src/App/Renderer/useDiffStore'
import { useVaultStore } from '../../../src/App/Renderer/useVaultStore'
import { openText } from '../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { useSettingsStore } from '../../../src/renderer/src/stores/settingsStore.js'
import { useTabsStore } from '../../../src/renderer/src/stores/tabsStore.js'
import type { Snapshot, Tab } from './rulesSubject'

export type OpenTab = Tab & {
  ['sample']?: boolean
  ['untitled']?: boolean
  ['dirty']?: boolean
  ['openWith']?: boolean
  scrollTop?: number
}

export interface OpenOptions {
  ['diffSaved']?: boolean
  entryId?: string
  ['reuseBlank']?: boolean
  name?: string
  ['transient']?: boolean
}

interface Held {
  tabs: () => OpenTab[]
  activeId: () => string | null
  activeTab: () => OpenTab | null
  canAdd: () => boolean
  // Whether a comparison can be given a tab: a free one, or for one of
  // git's a throwaway to take over.
  canHost: (isTransient: boolean) => boolean
  isVisible: () => boolean
  isUnsaved: (tab: OpenTab | null | undefined) => boolean
  pendingClose: () => string[] | null
  pendingEvict: () => { id: string } | null
  sessionDropped: () => number
}

export interface TabStore extends Held {
  init: () => void
  activate: (id: string) => void
  step: (delta: number) => void
  open: (snapshot?: object, options?: OpenOptions) => string | null
  newTab: (options?: { ['paste']?: boolean; ['transient']?: boolean }) => string | null
  newUntitledTab: () => string | null
  showStart: () => void
  openSnippet: (editing: { id: string | null }, name?: string) => string | null
  setSnippetMeta: (
    id: string,
    meta: { title?: string; ['dirty']?: boolean; snippetId?: string }
  ) => void
  close: (id: string) => void
  closeMany: (ids: string[]) => void
  requestClose: (id: string) => void
  requestActiveClose: () => void
  requestCloseMany: (ids: string[]) => void
  requestMenuAction: (anchorId: string, action: string) => void
  confirmClose: () => void
  cancelClose: () => void
  confirmEvict: () => void
  cancelEvict: () => void
  markActiveTransient: (isTransient: boolean) => void
  markActiveOpenWith: (isOpenWith: boolean) => void
  unlinkActiveEntry: () => void
  forgetEntry: (entryId: string) => void
  rename: (id: string, name: string) => void
  syncActiveTitle: () => void
  saveSession: () => Promise<void>
  restoreSession: () => Promise<number>
  setRestoreSession: (isOn: boolean) => void
}

export interface TabsDesk {
  readonly tabs: TabStore
  readonly comparison: ReturnType<typeof useDiffStore>
  // Each saved comparison renamed through a tab: its id and its new name.
  readonly renames: [string, string][]
  setAutoCloseOldest: (isOn: boolean) => void
  // How far down the comparison on screen is scrolled; null for no view.
  scrollTo: (top: number | null) => void
  // The session has been read back, as it has in an app that is running.
  markSessionRead: () => void
  storedSession: () => string | null
  putStoredSession: (text: string) => void
  // The names the stored session is kept under, and one byte of it turned.
  storedFields: () => string[]
  tamperSession: () => void
  // The vault's key cannot be had: for opening the session, or sealing it.
  lockKey: () => void
  breakSealing: () => void
  // The key that seals this desk's session, for a box sealed by hand.
  sealWith: (text: string, aad: string) => Promise<string>
  // A new window over the same disk and the same key.
  relaunch: () => TabsDesk
}

const SESSION_STORE = 'diffbro.session'

interface Disk {
  readonly key: Buffer
  isKeyLocked: boolean
  isSealingBroken: boolean
}

function legacyApi(disk: Disk): object {
  return {
    readFile: async (path: string): Promise<object> =>
      Promise.resolve({ path, name: path.split('/').pop(), content: 'x' }),
    vaultEncrypt: async (text: string, aad: string): Promise<object> =>
      Promise.resolve(
        disk.isSealingBroken ? { error: 'vault-key-unavailable' } : sealText(disk.key, text, aad)
      ),
    vaultDecrypt: async (box: never, aad: string): Promise<unknown> =>
      Promise.resolve(
        disk.isKeyLocked ? { error: 'vault-key-unavailable' } : openText(disk.key, box, aad)
      )
  }
}

type Actions = Omit<TabStore, keyof Held>

// The legacy store, read by the members the suites use.
interface Legacy extends Actions {
  tabs: OpenTab[]
  activeId: string | null
  active: OpenTab | null
  canAdd: boolean
  canHost: (isTransient: boolean) => boolean
  ['visible']: boolean
  ['unsaved']: (tab: OpenTab | null | undefined) => boolean
  pendingClose: string[] | null
  pendingEvict: { id: string } | null
  sessionDropped: number
  ['sessionReady']: boolean
}

function heldBy(legacy: Legacy): Held {
  return {
    tabs: () => legacy.tabs,
    activeId: () => legacy.activeId,
    activeTab: () => legacy.active,
    canAdd: () => legacy.canAdd,
    canHost: (isTransient) => legacy.canHost(isTransient),
    isVisible: () => legacy.visible,
    isUnsaved: (tab) => legacy.unsaved(tab),
    pendingClose: () => legacy.pendingClose,
    pendingEvict: () => legacy.pendingEvict,
    sessionDropped: () => legacy.sessionDropped
  }
}

const ACTIONS = [
  'init',
  'activate',
  'step',
  'open',
  'newTab',
  'newUntitledTab',
  'showStart',
  'openSnippet',
  'setSnippetMeta',
  'close',
  'closeMany',
  'requestClose',
  'requestActiveClose',
  'requestCloseMany',
  'requestMenuAction',
  'confirmClose',
  'cancelClose',
  'confirmEvict',
  'cancelEvict',
  'markActiveTransient',
  'markActiveOpenWith',
  'unlinkActiveEntry',
  'forgetEntry',
  'rename',
  'syncActiveTitle',
  'saveSession',
  'restoreSession',
  'setRestoreSession'
] as const

function storeOver(legacy: Legacy): TabStore {
  const actions = Object.fromEntries(
    ACTIONS.map((name) => [
      name,
      (...given: unknown[]): unknown => Reflect.apply(legacy[name], legacy, given)
    ])
  ) as unknown as Actions
  return { ...heldBy(legacy), ...actions }
}

const storedBox = (): Record<string, unknown> =>
  JSON.parse(String(localStorage.getItem(SESSION_STORE))) as Record<string, unknown>

function deskOver(disk: Disk): TabsDesk {
  setActivePinia(createPinia())
  Reflect.set(window, 'api', legacyApi(disk))
  const legacy = useTabsStore() as unknown as Legacy
  const renames: [string, string][] = []
  Object.assign(useVaultStore(), {
    rename: (id: string, name: string): void => void renames.push([id, name])
  })
  return {
    tabs: storeOver(legacy),
    comparison: useDiffStore(),
    renames,
    setAutoCloseOldest: (isOn): void => {
      Object.assign(useSettingsStore(), { autoCloseOldest: isOn })
    },
    scrollTo: (top): void => {
      cameraScroller.register(top === null ? null : ({ scrollTop: () => top } as never))
    },
    markSessionRead: (): void => {
      Object.assign(legacy, { ['sessionReady']: true })
    },
    storedSession: () => localStorage.getItem(SESSION_STORE),
    putStoredSession: (text): void => {
      localStorage.setItem(SESSION_STORE, text)
    },
    storedFields: () => Object.keys(storedBox()),
    tamperSession: (): void => {
      const box = storedBox()
      const sealed = Buffer.from(String(box['data']), 'base64')
      sealed[0] = Number(sealed[0]) ^ 0xff
      localStorage.setItem(
        SESSION_STORE,
        JSON.stringify({ ...box, data: sealed.toString('base64') })
      )
    },
    lockKey: (): void => {
      Object.assign(disk, { isKeyLocked: true })
    },
    breakSealing: (): void => {
      Object.assign(disk, { isSealingBroken: true })
    },
    sealWith: async (text, aad) => Promise.resolve(JSON.stringify(sealText(disk.key, text, aad))),
    relaunch: () => deskOver({ ...disk, isKeyLocked: false, isSealingBroken: false })
  }
}

// A fresh install: nothing stored, no tab yet.
export function openDesk(): TabsDesk {
  localStorage.clear()
  cameraScroller.register(null)
  return deskOver({ key: randomBytes(32), isKeyLocked: false, isSealingBroken: false })
}

// A running app with a tab for each comparison given, the last in front.
export function deskWith(...comparisons: Snapshot[]): TabsDesk {
  const desk = openDesk()
  desk.tabs.init()
  desk.markSessionRead()
  for (const comparison of comparisons) desk.tabs.open(comparison)
  return desk
}
