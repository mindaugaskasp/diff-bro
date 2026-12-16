// The one file that knows where main's entry lives and what it reaches for:
// its boot order, the single-instance lock, the launches the OS hands it, and
// the `mcp` branch. The suite beside it is frozen through the conversion; only
// these bindings move.
//
// Every collaborator is a recording stand-in, made afresh for each launch, so
// nothing reads the real profile, home or terminal.
import { vi } from 'vitest'
import { type FakeElectronWorld, newElectron } from './fakeElectron'
import { type Listener, type WindowFake, emit, openWindow } from './fakeWindow'

export interface LaunchOptions {
  // The words after the executable.
  readonly words?: readonly string[]
  readonly isPackaged?: boolean
  readonly switches?: readonly string[]
  readonly platform?: NodeJS.Platform
  readonly isLockWon?: boolean
  readonly settings?: Readonly<Record<string, unknown>>
  // What the terminal prompt for `new snippet` answers.
  readonly typedDraft?: unknown
  // What a second launch's draft file holds.
  readonly handedDraft?: unknown
}

export interface LogRecord {
  readonly source: string
  readonly message: string
  readonly level?: string
  readonly context?: unknown
  readonly stack?: unknown
}

export interface CliRouting {
  readonly argv: unknown
  readonly cwd: unknown
  readonly command: unknown
}

interface TrayLent {
  readonly openMainWindow: () => unknown
  readonly toggleQuickLook: () => unknown
}

interface Backup {
  readonly backupIfDue: () => void
}

interface Held {
  options: LaunchOptions
  readonly events: string[]
  readonly exits: number[]
  readonly lockPayloads: unknown[]
  readonly logged: LogRecord[]
  readonly routed: CliRouting[]
  readonly windows: WindowFake[]
  readonly closeToTray: (() => unknown)[]
  readonly restores: (() => void)[]
  stdout: string
  stderr: string
  electron: FakeElectronWorld
  onReady: (() => void) | null
  readonly chained: Promise<unknown>[]
  quickLookOpener: ((options: unknown) => unknown) | null
  trayLent: TrayLent | null
  startedWith: Readonly<Record<string, unknown>> | null
  backup: Backup | null
  archiveLent: unknown
  offerLent: (() => unknown) | null
  storeTextAsker: (() => unknown) | null
}

const held: Held = {
  options: {},
  events: [],
  exits: [],
  lockPayloads: [],
  logged: [],
  routed: [],
  windows: [],
  closeToTray: [],
  restores: [],
  stdout: '',
  stderr: '',
  electron: newElectron(false),
  onReady: null,
  chained: [],
  quickLookOpener: null,
  trayLent: null,
  startedWith: null,
  backup: null,
  archiveLent: null,
  offerLent: null,
  storeTextAsker: null
}

const note = (event: string): void => {
  held.events.push(event)
}

const noting =
  (event: string): (() => void) =>
  (): void => {
    note(event)
  }

const listenersOf = new Map<string, Listener[]>()

type Chain = Promise<undefined>['then']

// Never settles by itself: the case says when Electron is ready. What main
// chains on it is kept, so what startup throws reaches the case and is never
// an unhandled rejection.
function electronReady(): Promise<undefined> {
  const promise = new Promise<undefined>((resolve) => {
    held.onReady = (): void => {
      resolve(undefined)
    }
  })
  const chain: Chain = promise.then.bind(promise)
  const keptChain = ((...given: Parameters<Chain>) => {
    const chained = chain(...given)
    held.chained.push(chained)
    return chained
  }) as Chain
  Reflect.set(promise, 'then', keptChain)
  return promise
}

const bootApp = {
  get isPackaged(): boolean {
    return held.options.isPackaged ?? false
  },
  commandLine: {
    hasSwitch: (name: string): boolean => (held.options.switches ?? []).includes(name)
  },
  on(event: string, listener: Listener): void {
    note(`on ${event}`)
    listenersOf.set(event, [...(listenersOf.get(event) ?? []), listener])
  },
  ['getVersion']: (): string => '9.9.9',
  ['requestSingleInstanceLock'](payload: unknown): boolean {
    note('lock')
    held.lockPayloads.push(payload)
    return held.options.isLockWon ?? true
  },
  whenReady(): Promise<undefined> {
    note('whenReady')
    return electronReady()
  },
  exit(code?: number): void {
    note(`exit ${String(code ?? 0)}`)
    held.exits.push(code ?? 0)
  },
  quit: noting('quit'),
  relaunch: noting('relaunch')
}

// Lent on to the modules; main itself never reads it.
const CLIPBOARD = { ['readText']: (): string => '' }

const electronOf = (key: string | symbol): unknown => {
  if (key === 'app') return bootApp
  if (key === 'clipboard') return CLIPBOARD
  return typeof key === 'string' ? held.electron.module[key] : undefined
}

vi.mock(
  'electron',
  () =>
    new Proxy(
      {},
      {
        get: (_target, key): unknown => electronOf(key),
        ['has']: (_target, key): boolean => electronOf(key) !== undefined
      }
    )
)

vi.mock('../../../src/App/MainProcess/Boot/separateDevProfile', () => ({
  separateDevProfile: noting('dev profile')
}))
vi.mock('../../../src/App/MainProcess/Boot/applyHeadlessSwitches', () => ({
  applyHeadlessSwitches: noting('headless')
}))
// The bundle scheme is tested on its own; here it is registered and served unseen.
vi.mock('../../../src/App/MainProcess/Security/registerBundleScheme', () => ({
  registerBundleScheme: (): void => undefined
}))
vi.mock('../../../src/App/MainProcess/Security/serveBundle', () => ({
  serveBundle: (): void => undefined
}))
vi.mock('../../../src/App/MainProcess/ErrorLog/installCrashHooks', () => ({
  installCrashHooks: noting('crashHooks')
}))
vi.mock('../../../src/App/MainProcess/Security/installNetworkKillSwitch', () => ({
  installNetworkKillSwitch: (): void => {
    note('killSwitch')
    if (held.options.settings?.['killSwitchFails'] === true) throw new Error('no session')
  }
}))
vi.mock('../../../src/App/MainProcess/AppMenu/installMenu', () => ({
  installMenu: (): void => {
    note('menu')
    if (held.options.settings?.['menuFails'] === true) throw new Error('menu broke')
  }
}))
vi.mock('../../../src/App/MainProcess/Window/createWindow', () => ({
  createWindow: (options: { readonly show?: unknown }): WindowFake => {
    note(`window show=${String(options.show)}`)
    const made = openWindow({ ...options })
    held.windows.push(made)
    return made
  }
}))
vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: {
    settings: (): unknown => held.options.settings ?? {},
    storeText: (name: string): string => {
      note(`storeText ${name}`)
      return '[]'
    }
  }
}))
vi.mock('../../../src/App/MainProcess/Locale/mainLocale', () => ({
  MAIN_LOCALE: {
    chosen: (chosen: unknown): void => {
      note(`locale ${String(chosen)}`)
    }
  }
}))
vi.mock('../../../src/App/MainProcess/Locale/t', () => ({ t: (key: string): string => key }))
vi.mock('../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (record: LogRecord): void => {
    held.logged.push(record)
  }
}))
vi.mock('../../../src/App/MainProcess/Backup/backupOffer', () => ({
  BACKUP_OFFER: {
    lend: (offer: () => unknown): void => {
      note('offer lent')
      held.offerLent = offer
    },
    offer: (): void => undefined
  }
}))
vi.mock('../../../src/App/MainProcess/Backup/backupArchive', () => ({
  BACKUP_ARCHIVE: {
    lend: (backup: unknown): void => {
      note('archive lent')
      held.archiveLent = backup
    }
  }
}))
vi.mock('../../../src/App/MainProcess/startModules', () => ({
  startModules: (lent: Readonly<Record<string, unknown>>): unknown => {
    note('startModules')
    held.startedWith = lent
    held.backup = { backupIfDue: noting('backupIfDue') }
    return { backup: held.backup, lan: { start: noting('lanStart') } }
  }
}))
vi.mock('../../../src/App/MainProcess/QuickLook/launcher', () => ({
  LAUNCHER: { destroy: noting('launcherDestroy') }
}))
vi.mock('../../../src/App/MainProcess/Window/ensureMainWindow', () => ({
  ensureMainWindow: (): null => {
    note('ensureMainWindow')
    return null
  }
}))
vi.mock('../../../src/App/MainProcess/QuickLook/startQuickLook', () => ({
  startQuickLook: (opener: (options: unknown) => unknown, shortcut: unknown): void => {
    note(`quickLook ${String(shortcut)}`)
    held.quickLookOpener = opener
  }
}))
vi.mock('../../../src/App/MainProcess/QuickLook/toggleQuickLook', () => ({
  toggleQuickLook: noting('toggleQuickLook')
}))
vi.mock('../../../src/App/MainProcess/Tray/appTray', () => ({
  APP_TRAY: {
    attachCloseToTray: (window: unknown, isCloseToTray: () => unknown): void => {
      note(`attachCloseToTray ${String(held.windows.indexOf(window as WindowFake))}`)
      held.closeToTray.push(isCloseToTray)
    },
    install: (lent: TrayLent): void => {
      note('tray')
      held.trayLent = lent
    },
    markQuitting: noting('markQuitting')
  }
}))
vi.mock('../../../src/App/MainProcess/BundleUpdate/watchForBundleUpdate', () => ({
  watchForBundleUpdate: noting('bundleUpdate')
}))
vi.mock('../../../src/App/MainProcess/Claude/startMcp', () => ({ startMcp: noting('mcp') }))
vi.mock('../../../src/App/MainProcess/Cli/cliRoute', () => ({
  CLI_ROUTE: {
    routeCliArgv: (argv: unknown, cwd: unknown, command: unknown): void => {
      note('routeCli')
      held.routed.push({ argv, cwd, command })
    },
    routeOpenWith: (files: readonly unknown[]): void => {
      note(`openWith ${files.join(',')}`)
    },
    rendererReady: (sender: unknown): void => {
      note(`rendererReady ${String(sender)}`)
    },
    keepLeftoversSwept: noting('sweepLeftovers')
  }
}))
vi.mock('../../../src/Modules/Comparison/index', () => ({
  hashBuffer: (): unknown => ({}),
  hashFile: async (): Promise<unknown> => Promise.resolve({}),
  batchOpenFiles:
    (route: (files: readonly unknown[]) => void, waitMs: number) =>
    (path: unknown): void => {
      note(`batched ${String(waitMs)}`)
      route([path])
    }
}))
vi.mock('../../../src/App/MainProcess/Cli/cli', async () => {
  const { startCli } = await import('../../../src/Modules/Cli/index')
  const real = startCli({
    translate: (key) => key,
    splitRevision: () => null,
    syntaxes: [],
    shimPlace: () => ({ exePath: '', home: '', entryPath: null, platform: 'linux' }),
    isInstallConfirmed: async () => Promise.resolve(false)
  })
  return {
    CLI: {
      ...real,
      askForDraft: async (_flags: unknown, storeText: () => unknown): Promise<unknown> => {
        note('askForDraft')
        held.storeTextAsker = storeText
        return Promise.resolve(held.options.typedDraft ?? null)
      },
      stageDraft: (): string => {
        note('stageDraft')
        return 'staged-draft-path'
      },
      takeDraft: (path: unknown): unknown => {
        note(`takeDraft ${String(path)}`)
        return held.options.handedDraft ?? null
      },
      discardDraft: (path: unknown): void => {
        note(`discardDraft ${String(path)}`)
      },
      sweepDrafts: noting('sweepDrafts')
    }
  }
})
vi.mock('../../../src/App/MainProcess/Comparison/comparison', () => ({
  COMPARISON: { routes: [] }
}))
vi.mock('../../../src/App/MainProcess/ImageExport/imageExport', () => ({
  IMAGE_EXPORT: { routes: [] }
}))
vi.mock('../../../src/App/MainProcess/Sharing/sharing', () => ({ SHARING: { routes: [] } }))
vi.mock('../../../src/App/MainProcess/Merge/merge', () => ({ MERGE: { routes: [] } }))
vi.mock('../../../src/App/MainProcess/Snippets/snippets', () => ({ SNIPPETS: { routes: [] } }))
vi.mock('../../../src/App/MainProcess/Mail/mailLent', () => ({ mailLent: {} }))
vi.mock('../../../src/App/MainProcess/Runner/runnerLent', () => ({ runnerLent: {} }))
vi.mock('../../../src/App/MainProcess/Claude/claudeLent', () => ({ claudeLent: {} }))
vi.mock('../../../src/App/MainProcess/LAN/lanLent', () => ({ lanLent: {} }))

const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve()
}

function forgetLaunch(options: LaunchOptions): void {
  held.options = options
  held.events.length = 0
  held.exits.length = 0
  held.lockPayloads.length = 0
  held.logged.length = 0
  held.routed.length = 0
  held.windows.length = 0
  held.closeToTray.length = 0
  held.stdout = ''
  held.stderr = ''
  held.electron = newElectron(options.isPackaged ?? false)
  held.onReady = null
  held.chained.length = 0
  held.quickLookOpener = null
  held.trayLent = null
  held.startedWith = null
  held.backup = null
  held.archiveLent = null
  held.offerLent = null
  held.storeTextAsker = null
  listenersOf.clear()
}

function stageCommandLine(options: LaunchOptions): void {
  const { argv, platform } = process
  process.argv = ['/opt/diffbro/electron', ...(options.words ?? [])]
  Object.defineProperty(process, 'platform', { value: options.platform ?? 'linux' })
  const toStdout = vi.spyOn(process.stdout, 'write').mockImplementation((text) => {
    held.stdout += String(text)
    return true
  })
  const toStderr = vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    held.stderr += String(text)
    return true
  })
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  held.restores.push(() => {
    process.argv = argv
    Object.defineProperty(process, 'platform', { value: platform })
    toStdout.mockRestore()
    toStderr.mockRestore()
    vi.useRealTimers()
  })
}

// A fresh process importing main's entry with this command line.
export async function launch(options: LaunchOptions = {}): Promise<void> {
  forgetLaunch(options)
  stageCommandLine(options)
  vi.resetModules()
  await import('../../../src/App/MainProcess/main')
  await flush()
}

// Electron says it is ready; what startup throws is thrown here.
export async function becomeReady(): Promise<void> {
  const onReady = held.onReady
  held.onReady = null
  const chained = held.chained.splice(0)
  onReady?.()
  await Promise.all(chained)
}

// The process ends: what the launch changed of it is put back.
export function endLaunch(): void {
  for (const restore of held.restores.splice(0)) restore()
}

export function emitApp(event: string, ...given: readonly unknown[]): void {
  for (const listener of listenersOf.get(event) ?? []) listener(...given)
}

// The OS opens a file with the app; true when the default was prevented.
export function hasTakenOverOpenFile(path: string): boolean {
  const told = {
    isPrevented: false,
    preventDefault(): void {
      this.isPrevented = true
    }
  }
  emitApp('open-file', told, path)
  return told.isPrevented
}

export function advance(waitMs: number): void {
  vi.advanceTimersByTime(waitMs)
}

export const events = (): readonly string[] => [...held.events]
export const exits = (): readonly number[] => [...held.exits]
export const stdout = (): string => held.stdout
export const stderr = (): string => held.stderr
export const lockPayloads = (): readonly unknown[] => [...held.lockPayloads]
export const loggedRecords = (): readonly LogRecord[] => [...held.logged]
export const cliRoutings = (): readonly CliRouting[] => [...held.routed]
export const closeToTrayOf = (index: number): unknown => held.closeToTray[index]?.()
export const quickLookOpener = (): ((options: unknown) => unknown) | null => held.quickLookOpener
export const trayLent = (): TrayLent | null => held.trayLent
export const archiveLent = (): unknown => held.archiveLent
export const startedBackup = (): unknown => held.backup
export const offerLent = (): (() => unknown) | null => held.offerLent
export const askedStoreText = (): unknown => held.storeTextAsker?.()

// What the modules hear when the renderer says it is listening.
export function tellRendererReady(sender: unknown): void {
  const ready = held.startedWith?.['cliReady'] as ((sender: unknown) => void) | undefined
  ready?.(sender)
}

// What the modules were lent to translate with.
export function lentTranslate(key: string): unknown {
  const translate = held.startedWith?.['translate'] as ((key: string) => unknown) | undefined
  return translate?.(key)
}

export function closeWindow(index: number): void {
  const window = held.windows[index]
  if (window) emit(window, 'closed')
}
