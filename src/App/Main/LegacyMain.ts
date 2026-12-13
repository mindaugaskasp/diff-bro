import type { MessageBoxOptions, OpenDialogOptions } from 'electron'
import type { VaultModule } from '../../Modules/Vault/index'
import type { ChannelHost } from '../../Shared/Ipc/registerChannels'
import type { Route } from '../../Shared/Ipc/route'
import type { LegacyClaude } from './LegacyClaude'
import type { LegacyLan } from './LegacyLan'

interface LogRecord {
  readonly source: string
  readonly message: string
  readonly stack?: string | undefined
}

// Electron's dialog, by the one method used and under Electron's own names.
type PickAnswer = Readonly<Record<'canceled', boolean>> & { readonly filePaths: readonly string[] }

interface LegacyDialog {
  showOpenDialog(options: {
    readonly title: string
    readonly properties: readonly string[]
  }): Promise<PickAnswer>
}

// Electron's clipboard, by the methods used and under Electron's own names.
interface LegacyClipboard {
  readonly ['readText']: () => string
  readonly ['writeText']: (text: string) => void
  readonly clear: () => void
  readonly ['writeBuffer']: (format: string, bytes: Buffer) => void
}

// Electron's app, by the two methods used.
interface LegacyApp {
  readonly ['getPath']: (name: 'temp') => string
  readonly on: (event: 'will-quit', listener: () => unknown) => unknown
}

// An answer of the legacy main process, whose shape is its own.
type LegacyAnswer = unknown

// What App/Main's mailLent lends: Sharing's trust store, sealer and identity
// key, the App shell's link policy, and Electron's dialog and shell.
export interface LegacyMail {
  readonly addressesFor: (fingerprints: readonly string[]) => Promise<LegacyAnswer>
  readonly sealAndWrite: (request: {
    readonly entry: unknown
    readonly recipientFps: readonly string[]
    readonly identity: unknown
  }) => Promise<LegacyAnswer>
  readonly ['getIdentity']: () => Promise<unknown>
  readonly pubWithLabel: (label: string | null) => Promise<LegacyAnswer>
  readonly keyFileBasename: (label: string, fingerprint: string) => string
  readonly encodePublicKey: (pub: unknown) => string | Uint8Array
  // Answers with { error } when the identity key cannot be read.
  readonly guardIdentity: (run: () => Promise<unknown>) => () => Promise<LegacyAnswer>
  readonly isSafeMailtoUrl: (
    url: string,
    options: Readonly<Record<'allowEmptyAddressee', boolean>>
  ) => boolean
  // The window a request came from, or none.
  readonly windowOf: (sender: unknown) => unknown
  readonly showMessageBox: (parent: unknown, options: MessageBoxOptions) => Promise<LegacyAnswer>
  readonly openExternal: (url: string) => Promise<void>
  readonly showItemInFolder: (path: string) => void
}

// A window's web contents, by what a run's reports need.
export interface LegacySender {
  readonly id: number
  isDestroyed(): boolean
  send(channel: string, report: unknown): void
  once(event: 'destroyed', listener: () => void): unknown
}

// What App/Main's runnerLent lends: Electron's dialogs over the asking
// window, the runners file and the library's secrets. Each takes the IPC event.
export interface LegacyRunner {
  readonly settingsFile: () => string
  readonly isSecretSnippet: (snippetId: string) => boolean
  readonly senderOf: (event: unknown) => LegacySender
  readonly showMessageBox: (event: unknown, options: MessageBoxOptions) => Promise<LegacyAnswer>
  readonly showOpenDialog: (event: unknown, options: OpenDialogOptions) => Promise<LegacyAnswer>
  readonly homedir: () => string
}

type SyncListen = (name: string, listener: (event: object, request: unknown) => void) => void
type ListenOnce = (name: string, listener: () => void) => void

export interface LegacyMain {
  // Electron's ipcMain, by the two methods used: nothing here imports Electron.
  // A test that opens no window lends no `on`: nothing waits on a sync channel.
  readonly ipcMain: Readonly<Record<'handle', ChannelHost['listen']>> &
    Partial<Record<'on', SyncListen>> &
    Partial<Record<'once', ListenOnce>>
  readonly appendLog: (entry: LogRecord) => void
  readonly hashBuffer: (bytes: Uint8Array) => Record<string, string>
  readonly hashFile: (path: string) => Promise<Record<string, string>>
  readonly stat: (path: string) => Promise<{ readonly size: number }>
  readonly dialog: LegacyDialog
  readonly translate: (key: string, named?: Readonly<Record<string, string>>) => string
  readonly clipboard: LegacyClipboard
  readonly app: LegacyApp
  readonly mail: LegacyMail
  // Started by src/main/vault.js, which both processes load: it arrives here
  // already running.
  readonly vault: Pick<VaultModule, 'routes' | 'syncRoutes' | 'folder' | 'fileAt' | 'settings'>
  // Started by App/Main's SHARING, which the rest of legacy main reaches it
  // through: only its channels are left to register.
  readonly sharing: { readonly routes: Route[] }
  // Started by App/Main's MERGE, which the CLI route sends a mergetool launch to.
  readonly merge: { readonly routes: Route[] }
  // Started by src/main/snippets.js, which lends it the Sharing module's sealing.
  readonly snippets: { readonly routes: Route[] }
  // Started by src/main/files.js, which lends it the dialogs and the clipboard.
  readonly comparison: { readonly routes: Route[] }
  readonly imageExport: { readonly routes: Route[] }
  readonly runner: LegacyRunner
  readonly claude: LegacyClaude
  readonly lan: LegacyLan
  // The terminal command is started before the app is ready, so it arrives
  // here already running and only its channels are left to register.
  readonly cli: { readonly routes: Route[] }
  // The renderer says it is listening for terminal commands: one-way, never answered.
  readonly cliReady?: (sender: unknown) => void
}
