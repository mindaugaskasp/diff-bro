import type { ClaudeClient, ClaudeStorePorts } from '../../../Modules/Claude/renderer'
import type { ViewerDesk } from '../../../Modules/Comparison/renderer'
import type { ShimClient } from '../../../Modules/Cli/renderer'
import type { LanClient, LanEvents } from '../../../Modules/LAN/renderer'
import type { RunnerClient, RunnerStorePorts } from '../../../Modules/Runner/renderer'
import type { MailClient } from '../../../Modules/Mail/renderer'
import type { GitToolClient, MergeClient } from '../../../Modules/Merge/renderer'
import type {
  ArchiveClient,
  SharingClient,
  SharingNetwork
} from '../../../Modules/Sharing/renderer'
import type { SnippetsClient } from '../../../Modules/Snippets/renderer'
import type { HashClient } from '../../../Modules/TextTools/renderer'
import type { ImageExportPorts } from '../../../Modules/ImageExport/renderer'
import type { VaultClient } from '../../../Modules/Vault/renderer'
import type { CopyText } from '../../../Shared/Ports/CopyText'
import type { TextCryptClient } from '../TextTools/useTextCrypt'

// The image channels, as the picture store calls them.
type ImageClient = ImageExportPorts['camera']

// The stream channels, as the streamed view calls them.
type StreamClient = ViewerDesk['streams']

// An answer of a legacy channel, whose shape is its own.
type LegacyAnswer = Readonly<Record<string, unknown>>

// What the composition root reads off the preload's window.api.
interface WindowApi
  extends
    HashClient,
    ShimClient,
    RunnerClient,
    ClaudeClient,
    LanClient,
    VaultClient,
    SharingClient,
    MergeClient,
    GitToolClient,
    SnippetsClient,
    ArchiveClient,
    StreamClient,
    ImageClient,
    Pick<MailClient, 'mailHandoff'> {
  readonly onInboxChanged: ClaudeStorePorts['onInboxChanged']
  // What main says of sharing on the local network without being asked.
  readonly onLanChanged: LanEvents['onChanged']
  readonly onLanPairing: LanEvents['onPairing']
  readonly onLanItemArrived: LanEvents['onOfferArrived']
  readonly onLanItemsChanged: LanEvents['onOffersChanged']
  readonly onLanRevoked: LanEvents['onRevoked']
  // What main sends while a run goes on.
  readonly onRunOutput: RunnerStorePorts['reports']['onOutput']
  readonly onRunExit: RunnerStorePorts['reports']['onExit']
  readonly copyText: CopyText
  // Main says when a newer build replaced the bundle under the running app.
  readonly onAppUpdated: (listener: (version: string) => void) => () => void
  readonly appVersion: string
  // The tour's sample pair, contents and all; null where main has none.
  readonly demoFiles: () => Promise<
    readonly { readonly name: string; readonly content: string }[] | null
  >
  readonly relaunch: () => Promise<unknown>
  // Show in folder: the window names a store, main finds its file.
  readonly storeReveal: (name: 'vault' | 'snippets') => Promise<LegacyAnswer>
  // Settings ▸ Storage: main picks the folder and confirms, or says why not.
  readonly ['dataDirChoose']: () => Promise<LegacyAnswer>
  readonly ['dataDirReset']: () => Promise<LegacyAnswer>
  readonly ['dataDirGet']: () => Promise<unknown>
  readonly ['dataDirReveal']: () => Promise<LegacyAnswer>
  // Settings ▸ Logs, the same way: main picks, names and reveals the folder.
  readonly ['logDirGet']: () => Promise<LegacyAnswer>
  readonly logDirChoose: () => Promise<LegacyAnswer>
  readonly logDirReset: () => Promise<LegacyAnswer>
  readonly revealLog: () => Promise<void>
  readonly ['clearLog']: () => Promise<boolean>
  // The rolling backups, each named by the name the shelf gave.
  readonly ['listBackups']: () => Promise<
    readonly { readonly name: string; readonly at: number; readonly bytes: number }[]
  >
  readonly restoreBackup: (name: string) => Promise<LegacyAnswer>
  readonly pruneBackups: (days: number) => Promise<LegacyAnswer>
  // What the in-app menu bar asks of main directly, past the registry.
  readonly quickLookToggle: () => Promise<void>
  // Main builds the native menu: the window says what its View rows should name.
  readonly noteMenuView: (view: {
    readonly isSidebarHidden: boolean
    readonly isDarkGround: boolean
  }) => Promise<void>
  readonly toggleDevTools: () => Promise<void>
  readonly quit: () => Promise<void>
  readonly reportIssue: (title?: unknown) => Promise<void>
  // DevTools is offered only to a build that is not packaged.
  readonly ['isPackaged']: () => Promise<boolean>
  // Text encryption: main holds the keys, the window hands it text.
  readonly encryptText: TextCryptClient['encryptText']
  readonly decryptText: TextCryptClient['decryptText']
  readonly decryptTextRaw: TextCryptClient['decryptTextRaw']
  // The error log, as the report dialog copies and reveals it.
  readonly readLog: () => Promise<{ readonly path: string; readonly content: string }>
  // The login item is the system's to hold: main asks it and sets it.
  readonly startAtLogin: () => Promise<unknown>
  readonly setStartAtLogin: (isOn: boolean) => Promise<LegacyAnswer>
  // Main registers the quick look-up's binding with the system, and is
  // told to be silent while a new one is captured.
  readonly quickLookSetShortcut: (accelerator: string) => Promise<LegacyAnswer>
  readonly quickLookCapturingShortcut: (isCapturing: boolean) => void
  // The launcher asks main to hide it once a copy has been taken.
  readonly quickLookHide: () => Promise<unknown>
  // The launcher hands a row to the main window, and is told when it is
  // summoned and when to fade out before main hides it.
  readonly quickLookOpen: (row: { readonly kind: string; readonly id: string }) => Promise<unknown>
  // The card's size for a resized launcher; whether the pointer is over it for an overlay one.
  readonly quickLookFit: (size: {
    readonly width: number
    readonly height: number
  }) => Promise<unknown>
  readonly quickLookPointer: (pointed: { readonly isOverCard: boolean }) => Promise<unknown>
  readonly onQuickLookShow: (listener: () => void) => () => void
  readonly onQuickLookDismiss: (listener: () => void) => () => void
  // The main window: a launcher result to open, a menu action, a terminal command.
  readonly onQuickLookOpen: (listener: (payload: unknown) => void) => () => void
  readonly onMenuAction: (listener: (action: string) => void) => () => void
  readonly onCliCommand: (listener: (command: unknown) => void) => () => void
  // Main is reading a file the window asked for.
  readonly onFileReading: (listener: () => void) => () => void
  // The restored session is in place: main may release a held command.
  readonly cliReady: () => void
  // Main says each time the window enters or leaves full screen.
  readonly onFullScreenChange: (listener: (isFullScreen: boolean) => void) => () => void
  // A file the person picks, read by legacy main: its name and text, or null
  // when the picker was closed.
  readonly openFile: (kind: string) => Promise<LegacyAnswer | null>
  // One dialog for both sides: the paths picked, two at most, now readable.
  readonly openFilePair: () => Promise<readonly string[]>
  // A path main has vouched for, read: quietly, it asks nothing of the person.
  readonly readFile: (
    path: string,
    reading?: { readonly ['quiet']?: boolean }
  ) => Promise<LegacyAnswer | null>
  readonly exportDiffFile: (asked: {
    readonly text: string
    readonly format: string
    readonly name: string
  }) => Promise<LegacyAnswer | null>
  readonly copyAsFile: (name: string, content: string) => Promise<LegacyAnswer>
  readonly readText: () => Promise<string>
  // Registers a dropped file's path with main's read allowlist.
  readonly getPathForFile: (file: File) => string
  // The files on the clipboard, read as dropped files are.
  readonly readClipboardFiles: () => Promise<(LegacyAnswer | null)[]>
  // Links leave through legacy main, which fences the scheme and confirms.
  readonly openLink: (url: string) => Promise<LegacyAnswer>
  readonly openClaudeLink: (url: string) => Promise<LegacyAnswer>
  // Sending to people on the local network: the LAN module's channel, which
  // Sharing calls.
  readonly sendToPeers: SharingNetwork['send']
  // The key hand-off, still in the shape the legacy renderer read.
  readonly emailKey: (request: {
    readonly label?: string | undefined
    readonly ['reveal']?: boolean | undefined
  }) => Promise<LegacyAnswer>
}

declare global {
  interface Window {
    readonly api: WindowApi
  }
}
