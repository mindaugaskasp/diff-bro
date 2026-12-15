// The one file that knows where the main process's shell lives: the main
// window, the native menu, the quick look window, the tray and the error log.
// The suites beside it are frozen through the conversion; only these bindings
// move.
//
// Electron is a recording stand-in, made afresh for each case. The profile and
// the log folder are a scratch folder under the OS's temporary directory, and
// the home folder is a made-up one: nothing reads or writes a real profile.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { vi } from 'vitest'
import type { registerChannels as registerChannelsType } from '../../../src/Shared/Ipc/registerChannels'
import type { registerSyncChannels as registerSyncChannelsType } from '../../../src/Shared/Ipc/registerSyncChannels'
import { type FakeElectronWorld, type TrayFake, askChannel, newElectron } from './fakeElectron'
import {
  type Listener,
  type PageFake,
  type WindowFake,
  answerOnPage,
  openedWindows,
  pageOf
} from './fakeWindow'

const faked = vi.hoisted(() => {
  const home = '/srv/people/jane'
  return { home, homedir: (): string => home }
})

export const HOME = faked.home

// Noon UTC, so the day's log is the same date in every time zone the suite runs in.
const NOW = new Date('2026-12-13T12:00:00.000Z')
export const LOG_NAME = 'diffbro-2026-12-13.log'

export const TRAY_ICON = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../resources/tray.png'
)

interface Held {
  electron: FakeElectronWorld
  settings: unknown
  readonly scratch: string[]
  restorePlatform: () => void
}

const held: Held = {
  electron: newElectron(true),
  settings: {},
  scratch: [],
  restorePlatform: (): void => undefined
}

const electronOf = (key: string | symbol): unknown =>
  typeof key === 'string' ? held.electron.module[key] : undefined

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
vi.mock('../../../resources/tray.png?asset', () => ({ default: TRAY_ICON }))
vi.mock('os', async (importOriginal) => {
  const original = await importOriginal<{ readonly default: object }>()
  return {
    ...original,
    default: { ...original.default, homedir: faked.homedir },
    homedir: faked.homedir
  }
})
vi.mock('node:os', async (importOriginal) => {
  const original = await importOriginal<{ readonly default: object }>()
  return {
    ...original,
    default: { ...original.default, homedir: faked.homedir },
    homedir: faked.homedir
  }
})

interface LogRecord {
  readonly source?: unknown
  readonly level?: unknown
  readonly message?: unknown
  readonly stack?: unknown
  readonly context?: unknown
}

interface WindowGlue {
  createWindow: (options?: { readonly ['show']?: boolean }) => WindowFake
}

interface MenuGlue {
  installMenu: () => void
  registerMenuIpc: () => void
}

interface QuickLookGlue {
  isLauncher: (candidate: unknown) => boolean
  ensureMainWindow: () => WindowFake | null
  toggleQuickLook: () => void
  registerQuickLook: (openMainWindow: () => unknown) => void
  destroyQuickLook: () => void
  registerQuickLookFocusIpc: () => void
}

interface TrayHandlers {
  readonly openMainWindow?: () => void
  readonly toggleQuickLook?: () => void
}

interface TrayGlue {
  markQuitting: () => void
  attachCloseToTray: (window: WindowFake) => void
  installTray: (handlers: TrayHandlers) => TrayFake | null
  refreshTrayMenu: () => void
  setStartAtLogin: (isOn: unknown) => unknown
  ['startAtLogin']: () => boolean
  registerTrayIpc: () => void
}

interface CurrentLog {
  readonly path: string
  readonly content: string
}

interface LoggerGlue {
  ['getLogDir']: () => string
  appendLog: (record: LogRecord) => void
  ['readCurrentLog']: () => CurrentLog
  installCrashHooks: () => void
  registerLoggerIpc: () => void
}

interface Glue {
  readonly window: WindowGlue
  readonly menu: MenuGlue
  readonly quickLook: QuickLookGlue
  readonly tray: TrayGlue
  readonly logger: LoggerGlue
}

type Listen = (event: unknown, request: unknown) => Promise<unknown>

interface Settled {
  readonly ok: boolean
  readonly ['value']?: unknown
  readonly error?: unknown
}

type Legacy = (settled: Settled) => unknown

const withOk = (settled: Settled): unknown => ({ ok: true, ...(settled.value as object) })

const loginAnswerOf = (settled: Settled): unknown =>
  settled.ok ? { ok: true, openAtLogin: settled.value } : settled

// The channels answer a Result now; the suite reads each answer as it was.
const LEGACY_ANSWERS = new Map<string, Legacy>([
  ['log:error', (): unknown => true],
  ['log:clear', (): unknown => true],
  ['log:reveal', (): unknown => undefined],
  ['log:chooseDir', (settled): unknown => (settled.ok ? withOk(settled) : { ok: false })],
  ['log:resetDir', withOk],
  ['app:setStartAtLogin', loginAnswerOf],
  ['quicklook:setShortcut', (settled): unknown => (settled.ok ? { ok: true } : settled)]
])

function legacyAnswerOf(name: string, answer: unknown): unknown {
  const settled = answer as Settled
  const legacy = LEGACY_ANSWERS.get(name)
  return legacy ? legacy(settled) : settled.value
}

type Registrar = typeof registerChannelsType

// The channels as main registers them, on the stand-in ipcMain.
function registerRoutes(registerChannels: Registrar, routes: readonly unknown[]): void {
  const ipc = held.electron.ipcMain
  const host = {
    listen: (name: string, listener: Listen): void => {
      ipc.handle(name, async (event: unknown, request: unknown) =>
        legacyAnswerOf(name, await listener(event, request))
      )
    }
  }
  registerChannels(host, routes as never, () => undefined)
}

async function loadLogger(): Promise<LoggerGlue> {
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const { appendLog } = await import('../../../src/App/MainProcess/ErrorLog/appendLog')
  const { currentLog } = await import('../../../src/App/MainProcess/ErrorLog/currentLog')
  const crashHooks = await import('../../../src/App/MainProcess/ErrorLog/installCrashHooks')
  const { logFolder } = await import('../../../src/App/MainProcess/ErrorLog/logFolder')
  const { errorLogPortsOf } = await import('../../../src/App/MainProcess/ErrorLog/errorLogPortsOf')
  const { errorLogRoutes } = await import('../../../src/Modules/ErrorLog/index')
  return {
    ['getLogDir']: logFolder,
    appendLog: appendLog as LoggerGlue['appendLog'],
    ['readCurrentLog']: currentLog,
    installCrashHooks: crashHooks.installCrashHooks,
    registerLoggerIpc: (): void => {
      registerRoutes(registerChannels, errorLogRoutes(errorLogPortsOf()))
    }
  }
}

const closeToTrayOf = (): unknown =>
  (held.settings as { readonly ['closeToTray']?: unknown }).closeToTray

async function loadTray(): Promise<TrayGlue> {
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const appTray = (await import('../../../src/App/MainProcess/Tray/appTray')).APP_TRAY
  const { isStartingAtLogin } = await import('../../../src/App/MainProcess/Tray/isStartingAtLogin')
  const login = await import('../../../src/App/MainProcess/Tray/setStartAtLogin')
  const { trayPortsOf } = await import('../../../src/App/MainProcess/Tray/trayPortsOf')
  const { trayRoutes } = await import('../../../src/Modules/Tray/index')
  return {
    markQuitting: appTray.markQuitting,
    attachCloseToTray: (window): void => {
      appTray.attachCloseToTray(window as never, closeToTrayOf)
    },
    installTray: (handlers) => appTray.install(handlers) as TrayFake | null,
    refreshTrayMenu: appTray.refreshMenu,
    setStartAtLogin: (isOn) => loginAnswerOf(login.setStartAtLogin(isOn === true)),
    ['startAtLogin']: isStartingAtLogin,
    registerTrayIpc: (): void => {
      registerRoutes(registerChannels, trayRoutes(trayPortsOf()))
    }
  }
}

// A place never saved is left out now, where it was passed as undefined:
// Electron reads the two alike, and the suite reads it as it was.
const withPlace = (made: WindowFake): WindowFake => {
  Object.assign(made.options, { x: made.options['x'], y: made.options['y'] })
  return made
}

async function loadWindow(): Promise<WindowGlue> {
  const { createWindow } = await import('../../../src/App/MainProcess/Window/createWindow')
  return {
    createWindow: (options): WindowFake => withPlace(createWindow(options) as never)
  }
}

const storedShortcutOf = (): unknown =>
  (held.settings as { readonly quickLookShortcut?: unknown } | null)?.quickLookShortcut

async function loadQuickLook(): Promise<QuickLookGlue> {
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const launcher = (await import('../../../src/App/MainProcess/QuickLook/launcher')).LAUNCHER
  const { ensureMainWindow } = await import('../../../src/App/MainProcess/Window/ensureMainWindow')
  const { toggleQuickLook } = await import('../../../src/App/MainProcess/QuickLook/toggleQuickLook')
  const { startQuickLook } = await import('../../../src/App/MainProcess/QuickLook/startQuickLook')
  const { quickLookPortsOf } =
    await import('../../../src/App/MainProcess/QuickLook/quickLookPortsOf')
  const { armShortcutCapture } =
    await import('../../../src/App/MainProcess/QuickLook/armShortcutCapture')
  const { quickLookRoutes } = await import('../../../src/Modules/QuickLook/index')
  const { dismissQuickLook } =
    await import('../../../src/App/MainProcess/QuickLook/dismissQuickLook')
  // The launcher's page fades the card out, then asks main to hide it; this one asks at once.
  answerOnPage('quicklook:dismiss', dismissQuickLook)
  const ipc = held.electron.ipcMain
  return {
    isLauncher: launcher.isLauncher,
    ensureMainWindow: () => ensureMainWindow() as WindowFake | null,
    toggleQuickLook,
    // Main now registers the channels with every other module's; one call did both.
    registerQuickLook: (openMainWindow): void => {
      startQuickLook(openMainWindow as never, storedShortcutOf())
      registerRoutes(registerChannels, quickLookRoutes(quickLookPortsOf()))
    },
    destroyQuickLook: launcher.destroy,
    registerQuickLookFocusIpc: (): void => {
      ipc.on('quicklook:capturing-shortcut', armShortcutCapture)
    }
  }
}

type SyncRegistrar = typeof registerSyncChannelsType

// A channel the window waits on, answered on the event as Electron does.
function registerSyncRoutes(registerSyncChannels: SyncRegistrar, routes: readonly unknown[]): void {
  const ipc = held.electron.ipcMain
  const host = {
    listenSync: (name: string, listener: (request: unknown) => unknown): void => {
      ipc.on(name, (event: unknown, request: unknown) =>
        Object.assign(event as object, { returnValue: legacyAnswerOf(name, listener(request)) })
      )
    }
  }
  registerSyncChannels(host, routes as never, () => undefined)
}

interface Row {
  label?: unknown
  accelerator?: unknown
  readonly submenu?: readonly Row[]
}

// The legacy menu gave Notifications an accelerator of undefined, which the
// type of Electron's rows does not allow; Electron reads the two alike, and
// the suite reads the row as it was.
function withLegacyNotifications(rows: readonly Row[]): void {
  for (const row of rows) {
    if (row.label === 'Notifications' && !('accelerator' in row)) row.accelerator = undefined
    withLegacyNotifications(row.submenu ?? [])
  }
}

async function loadMenu(): Promise<MenuGlue> {
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const { registerSyncChannels } = await import('../../../src/Shared/Ipc/registerSyncChannels')
  const { installMenu } = await import('../../../src/App/MainProcess/AppMenu/installMenu')
  const { appMenuPortsOf } = await import('../../../src/App/MainProcess/AppMenu/appMenuPortsOf')
  const appMenu = await import('../../../src/Modules/AppMenu/index')
  return {
    installMenu: (): void => {
      installMenu()
      withLegacyNotifications((held.electron.stage.installed.at(-1) ?? []) as Row[])
    },
    registerMenuIpc: (): void => {
      registerRoutes(registerChannels, appMenu.appMenuRoutes(appMenuPortsOf()))
      registerSyncRoutes(registerSyncChannels, appMenu.appMenuSyncRoutes(appMenuPortsOf()))
    }
  }
}

async function loadGlue(): Promise<Glue> {
  const window = await loadWindow()
  const menu = await loadMenu()
  const quickLook = await loadQuickLook()
  const tray = await loadTray()
  const logger = await loadLogger()
  return { window, menu, quickLook, tray, logger }
}

// The platform as the case names it; the real one comes back with closeShell.
function stubPlatform(platform: string): void {
  held.restorePlatform()
  const original = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { ['value']: platform, configurable: true })
  held.restorePlatform = (): void => {
    if (original) Object.defineProperty(process, 'platform', original)
    held.restorePlatform = (): void => undefined
  }
}

export interface Launch {
  readonly platform?: string
  readonly isPackaged?: boolean
  readonly devUrl?: string
  // What readSettings answers.
  readonly settings?: unknown
  // Whether Electron can name a logs folder; without one the log goes under the profile.
  readonly hasLogsFolder?: boolean
}

export interface Shell extends Glue {
  readonly electron: FakeElectronWorld
  // The profile folder, Electron's userData.
  readonly profile: string
  // Electron's own logs folder.
  readonly logsFolder: string
  // A page with no window round it, to ask from.
  readonly page: PageFake
}

function newProfile(launch: Launch, electron: FakeElectronWorld): string {
  const profile = mkdtempSync(join(tmpdir(), 'diffbro-shell-'))
  held.scratch.push(profile)
  electron.app.folders.set('userData', profile)
  electron.app.folders.set('logs', join(profile, 'Logs'))
  if (launch.hasLogsFolder === false) electron.app.unnamedFolders.add('logs')
  return profile
}

// A fresh process: the platform, the variables and the settings as given, and
// an Electron nothing has asked.
export async function launchShell(launch: Launch = {}): Promise<Shell> {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: NOW })
  vi.stubEnv('ELECTRON_RENDERER_URL', launch.devUrl)
  stubPlatform(launch.platform ?? 'linux')
  held.settings = 'settings' in launch ? launch.settings : {}
  held.electron = newElectron(launch.isPackaged ?? true)
  const electron = held.electron
  const profile = newProfile(launch, electron)
  const glue = await loadGlue()
  return { ...glue, electron, profile, logsFolder: join(profile, 'Logs'), page: pageOf() }
}

export function closeShell(): void {
  held.restorePlatform()
  vi.unstubAllEnvs()
  vi.useRealTimers()
  for (const folder of held.scratch.splice(0)) rmSync(folder, { recursive: true, force: true })
}

export function setSettings(settings: unknown): void {
  held.settings = settings
}

export async function ask(
  shell: Shell,
  channel: string,
  ...given: readonly unknown[]
): Promise<unknown> {
  return askChannel(shell.electron.ipcMain, channel, { sender: shell.page }, ...given)
}

export async function askFrom(
  sender: PageFake,
  shell: Shell,
  ...[channel, ...given]: [string, ...unknown[]]
): Promise<unknown> {
  return askChannel(shell.electron.ipcMain, channel, { sender }, ...given)
}

// A synchronous channel's answer: what the handler sets on the event.
export async function askSync(shell: Shell, channel: string): Promise<unknown> {
  const event: { sender: PageFake; returnValue?: unknown } = { sender: shell.page }
  await askChannel(shell.electron.ipcMain, channel, event)
  return event.returnValue
}

export function elapse(milliseconds: number): void {
  vi.advanceTimersByTime(milliseconds)
}

const nextTurn = async (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve)
  })

// Waits on the real clock for what the file system does in the background.
export async function settle(isDone: () => boolean = (): boolean => false): Promise<void> {
  const until = performance.now() + 100
  while (!isDone() && performance.now() < until) await nextTurn()
}

export function putProfileFile(shell: Shell, name: string, text: string): void {
  writeFileSync(join(shell.profile, name), text)
}

export function textAt(path: string): string | null {
  return existsSync(path) ? readFileSync(path, 'utf-8') : null
}

export function makeFolder(path: string): void {
  mkdirSync(path, { recursive: true })
}

// The window the quick look shows in, if one was made.
export const launcherOf = (shell: Shell): WindowFake | undefined =>
  openedWindows().find((made) => shell.quickLook.isLauncher(made))

// ── the crash hooks ──────────────────────────────────────────────────────────

export interface CrashHooks {
  // The process-level listeners installed, by event.
  readonly installed: ReadonlyMap<string, Listener>
}

// Installs the crash hooks, catching what they hang on the process rather than
// letting them reach the test runner's own.
export function installCrashHooks(shell: Shell): CrashHooks {
  const installed = new Map<string, Listener>()
  const spy = vi.spyOn(process, 'on').mockImplementation(((event: string, listener: Listener) => {
    installed.set(event, listener)
    return process
  }) as unknown as typeof process.on)
  try {
    shell.logger.installCrashHooks()
  } finally {
    spy.mockRestore()
  }
  return { installed }
}

// ── the native menu ──────────────────────────────────────────────────────────

interface MenuRow {
  readonly label?: string
  readonly role?: string
  readonly type?: string
  readonly accelerator?: unknown
  readonly ['enabled']?: boolean
  readonly submenu?: readonly MenuRow[]
  readonly click?: (row: unknown, window: unknown) => unknown
}

const rowNameOf = (row: MenuRow): string => {
  if (row.type === 'separator') return '---'
  const role = row.role === undefined ? [] : [`(${row.role})`]
  return [...role, ...(row.label === undefined ? [] : [row.label])].join(' ')
}

const rowLineOf = (path: string, row: MenuRow): string => {
  const accelerator = 'accelerator' in row ? ` [${String(row.accelerator)}]` : ''
  const disabled = row.enabled === false ? ' (off)' : ''
  return `${path}${accelerator}${disabled}`
}

interface Walked {
  readonly path: string
  readonly line: string
  readonly row: MenuRow
}

function walk(rows: readonly MenuRow[], prefix: string): Walked[] {
  return rows.flatMap((row) => {
    const path = prefix === '' ? rowNameOf(row) : `${prefix} ▸ ${rowNameOf(row)}`
    return [{ path, line: rowLineOf(path, row), row }, ...walk(row.submenu ?? [], path)]
  })
}

const walkedOf = (template: unknown): Walked[] => walk((template ?? []) as MenuRow[], '')

// Every row of a menu template, one line each: its path of labels, its
// accelerator in brackets where it names one, `(role)`, `---` for a rule.
export const menuLines = (template: unknown): string[] =>
  walkedOf(template).map((walked) => walked.line)

// The application menu installed last.
export const installedMenu = (shell: Shell): unknown => shell.electron.stage.installed.at(-1)

// Clicks the row at the path in the menu given, as Electron does.
export async function clickMenu(template: unknown, path: string, window?: unknown): Promise<void> {
  const found = walkedOf(template).find((walked) => walked.path === path)
  if (!found?.row.click) throw new Error(`no clickable row ${path}`)
  await found.row.click({}, window)
  // A row's work is no longer handed back from its click: Electron ignores it.
  await nextTurn()
}

// The windows' `menu:action` messages, as `<window index> <action>`.
export const menuActions = (): string[] =>
  openedWindows().flatMap((made, index) =>
    made.webContents.messages
      .filter(([channel]) => channel === 'menu:action')
      .map(([, action]) => `${String(index)} ${String(action)}`)
  )

// ── the tray ─────────────────────────────────────────────────────────────────

// The tray's context menu as set last, as its template.
export const trayMenuOf = (tray: TrayFake): unknown =>
  (tray.menus.at(-1) as { readonly template?: unknown } | undefined)?.template

// ── the windows ──────────────────────────────────────────────────────────────

// What a window was made with, its web preferences and any of the names given left out.
export const chromeOf = (
  made: WindowFake,
  ...left: readonly string[]
): Readonly<Record<string, unknown>> =>
  Object.fromEntries(
    Object.entries(made.options).filter(([key]) => ![...left, 'webPreferences'].includes(key))
  )
