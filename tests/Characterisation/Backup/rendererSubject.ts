// The one file that knows where the Backup module's renderer code lives. The
// suite beside it was frozen through the conversion; only these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import { useConfigBackupStore } from '../../../src/App/Renderer/useConfigBackupStore'
import { loadPersisted, savePersisted } from '../../../src/renderer/src/persist.js'
import { useDiffStore } from '../../../src/renderer/src/stores/diffStore.js'
import { useSettingsStore } from '../../../src/renderer/src/stores/settingsStore.js'

export interface BackupStore {
  readonly mode: string | null
  // A destination handed over by `diffbro backup <path>`.
  pendingPath: string | null
  readonly open: (mode: 'backup' | 'restore') => void
  readonly close: () => void
  readonly run: (passphrase: string) => Promise<unknown>
  readonly runTo: (target: string, passphrase: string) => Promise<unknown>
  readonly restore: (passphrase: string) => Promise<unknown>
}

// The legacy settings store, by what the suite sets and reads. It is Settings'
// and is not converted here.
export interface Settings {
  readonly theme: string
  readonly userTheme: string
  readonly maxExportHeightPx: number
  readonly maxSnippetSizeKb: number
  readonly ['autoCloseOldest']: boolean
  readonly ['shutterSound']: boolean
  readonly setTheme: (id: string) => void
  readonly setLimit: (name: string, limit: number) => void
  readonly setAutoCloseOldest: (preference: boolean) => void
  readonly setShutterSound: (preference: boolean) => void
}

export type Bundle = Record<string, unknown> & { readonly settings: Record<string, unknown> }

type Answering = (...given: unknown[]) => unknown
type BackupAnswering = (bundle: Bundle, passphrase: unknown, target?: unknown) => unknown

// Sharing's channels for the configuration archive, which stay legacy: the
// suite answers them in the shapes main answers in.
const channels: Record<'backupConfig' | 'backupConfigTo' | 'restoreConfig', Answering> = {
  backupConfig: () => ({ canceled: true }),
  backupConfigTo: () => ({ error: 'unanswered' }),
  restoreConfig: () => ({ canceled: true })
}

function installChannels(): void {
  ;(window as unknown as { api: unknown }).api = {
    backupConfig: (...given: unknown[]): Promise<unknown> =>
      Promise.resolve(channels.backupConfig(...given)),
    backupConfigTo: (...given: unknown[]): Promise<unknown> =>
      Promise.resolve(channels.backupConfigTo(...given)),
    restoreConfig: (...given: unknown[]): Promise<unknown> =>
      Promise.resolve(channels.restoreConfig(...given))
  }
}

export const sharing = {
  onBackup: (answer: BackupAnswering): void => {
    channels.backupConfig = answer as Answering
  },
  onBackupTo: (answer: BackupAnswering): void => {
    channels.backupConfigTo = answer as Answering
  },
  onRestore: (answer: Answering): void => {
    channels.restoreConfig = answer
  }
}

// A machine that has never run the app.
export function freshMachine(): void {
  localStorage.clear()
  relaunch()
}

// The same machine, started again: stores are rebuilt over what was kept.
export function relaunch(): void {
  setActivePinia(createPinia())
  installChannels()
}

// The store as the app composes it, over the real legacy stores. A write
// answers in the shape main answered the legacy store in.
export function backupStore(): BackupStore {
  const store = useConfigBackupStore()
  return {
    get mode(): string | null {
      return store.mode
    },
    get pendingPath(): string | null {
      return store.pendingPath
    },
    set pendingPath(path: string | null) {
      store.pendingPath = path
    },
    open: store.open,
    close: store.close,
    run: store.run,
    runTo: async (target, passphrase): Promise<unknown> => {
      const written = await store.runTo(target, passphrase)
      return written.kind === 'written' ? { ok: true, path: written.path } : { ok: false }
    },
    restore: store.restore
  }
}

export function settings(): Settings {
  return useSettingsStore() as unknown as Settings
}

export function notice(): string | null {
  return (useDiffStore() as unknown as { notice: string | null }).notice
}

export function clearNotice(): void {
  ;(useDiffStore() as unknown as { notice: string | null }).notice = null
}

export function keepSession(text: string): void {
  savePersisted('session', text)
}

export function keptSession(): string | null {
  return loadPersisted('session') as string | null
}
