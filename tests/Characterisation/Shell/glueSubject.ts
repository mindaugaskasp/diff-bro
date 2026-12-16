// The one file that knows where the main process's glue lives: the session's
// kill switch and headless switches, the two windows' fences, the link routes
// and Report an Issue. The suites beside it are frozen through the conversion;
// only these bindings move.
//
// Electron is a recording stand-in, made afresh for each case; nothing is read
// from or written to a real profile.
import { vi } from 'vitest'
import {
  type FakeElectronWorld,
  type Stage,
  answersOf,
  askChannel,
  newElectron
} from './fakeElectron'
import {
  type Fields,
  type WindowFake,
  emit,
  navigationEvent,
  openWindow,
  openedWindows
} from './fakeWindow'

// The home folder Report an Issue anonymises a message against.
export const HOME = '/srv/people/jane'

const homedir = (): string => HOME

const held: { electron: FakeElectronWorld } = { electron: newElectron(true) }

const electronOf = (key: string | symbol): unknown =>
  typeof key === 'string' ? held.electron.module[key] : undefined

// The mock is made once per file; each case's Electron is reached through it.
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

// The catalogue is not this suite's: a key is answered with itself and its
// arguments.
vi.mock('../../../src/App/MainProcess/Locale/t', () => ({
  t: (key: string, args?: unknown): string =>
    args === undefined ? key : `${key} ${JSON.stringify(args)}`
}))
vi.mock('../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (): void => undefined
}))
vi.mock('../../../src/App/MainProcess/Tray/appTray', () => ({
  APP_TRAY: { refreshMenu: (): void => undefined }
}))
// A named import of a Node built-in may be read off its default export.
vi.mock('os', async (importOriginal) => {
  const original = await importOriginal<{ readonly default: object }>()
  return { ...original, default: { ...original.default, homedir }, homedir }
})
vi.mock('node:os', async (importOriginal) => {
  const original = await importOriginal<{ readonly default: object }>()
  return { ...original, default: { ...original.default, homedir }, homedir }
})

interface Setup {
  readonly devUrl?: string | undefined
  readonly docker?: string | undefined
  readonly isPackaged?: boolean
}

// A fresh process: the variables as given, and an Electron nothing has asked.
function freshElectron({ devUrl, docker, isPackaged }: Setup): FakeElectronWorld {
  vi.resetModules()
  vi.stubEnv('ELECTRON_RENDERER_URL', devUrl)
  vi.stubEnv('DIFFBRO_DOCKER', docker)
  held.electron = newElectron(isPackaged ?? devUrl === undefined)
  return held.electron
}

// ── the session ──────────────────────────────────────────────────────────────

interface SecurityGlue {
  readonly installNetworkKillSwitch: () => void
  readonly applyHeadlessSwitches: () => void
}

const loadSecurity = async (): Promise<SecurityGlue> => {
  const killSwitch = await import('../../../src/App/MainProcess/Security/installNetworkKillSwitch')
  const headless = await import('../../../src/App/MainProcess/Boot/applyHeadlessSwitches')
  return {
    installNetworkKillSwitch: killSwitch.installNetworkKillSwitch,
    applyHeadlessSwitches: headless.applyHeadlessSwitches
  }
}

export interface KillSwitch {
  // Every answer the session gives a page asking for the permission.
  permissionAnswers: (permission: string) => unknown[]
  // Every answer the session gives a request for the URL.
  requestAnswers: (url: string) => unknown[]
}

// The kill switch, installed in a packaged build, or a dev run serving from
// the URL given.
export async function installKillSwitch(devUrl?: string): Promise<KillSwitch> {
  const { session } = freshElectron({ devUrl })
  ;(await loadSecurity()).installNetworkKillSwitch()
  const { defaultSession } = session
  return {
    permissionAnswers: (permission) =>
      answersOf(defaultSession.permissionAsker, openWindow({}).webContents, permission),
    requestAnswers: (url) =>
      answersOf(defaultSession.webRequest.beforeRequest, { url, method: 'GET' })
  }
}

export interface HeadlessLaunch {
  readonly switches: readonly string[]
  readonly hardwareAccelerationOffs: number
}

// An unpackaged launch with DIFFBRO_DOCKER as given, or unset.
export async function launchHeadless(docker?: string): Promise<HeadlessLaunch> {
  const { app } = freshElectron({ docker, isPackaged: false })
  ;(await loadSecurity()).applyHeadlessSwitches()
  return {
    switches: [...app.commandLine.switches],
    hardwareAccelerationOffs: app.hardwareAccelerationOffs
  }
}

// ── the windows ──────────────────────────────────────────────────────────────

export interface WindowProbe {
  readonly options: Fields
  readonly webPreferences: Fields
  readonly loadedUrl: string | null
  readonly loadedFile: string | null
  // What the page is answered when it asks to open a window.
  openAnswer: (url: string) => unknown
  isNavigationPrevented: (url: string) => boolean
}

function probeOf(made: WindowFake | undefined): WindowProbe {
  if (!made) throw new Error('no window was made')
  const contents = made.webContents
  return {
    options: made.options,
    webPreferences: (made.options.webPreferences ?? {}) as Fields,
    loadedUrl: made.loadedUrl,
    loadedFile: made.loadedFile,
    openAnswer: (url) => contents.opener?.({ url, frameName: '', features: '' }),
    isNavigationPrevented: (url): boolean => {
      const event = navigationEvent()
      emit(contents, 'will-navigate', event, url)
      return event.isPrevented
    }
  }
}

// The main window, in a packaged build or a dev run serving from the URL given.
export async function openMainWindow(devUrl?: string): Promise<WindowProbe> {
  freshElectron({ devUrl })
  const { createWindow } = await import('../../../src/App/MainProcess/Window/createWindow')
  createWindow()
  return probeOf(openedWindows()[0])
}

// The quick look window, summoned for the first time on the platform given.
export async function openQuickLook(devUrl?: string, platform = 'linux'): Promise<WindowProbe> {
  freshElectron({ devUrl })
  const original = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { ['value']: platform, configurable: true })
  try {
    const { toggleQuickLook } =
      await import('../../../src/App/MainProcess/QuickLook/toggleQuickLook')
    toggleQuickLook()
  } finally {
    if (original) Object.defineProperty(process, 'platform', original)
  }
  return probeOf(openedWindows()[0])
}

// ── the routes out to the OS ─────────────────────────────────────────────────

interface Desk {
  readonly stage: Stage
  // The window of the page that asks.
  readonly askingWindow: unknown
}

export interface LinkRoutes extends Desk {
  openClaudeLink: (url: unknown) => Promise<unknown>
  openLink: (url: unknown) => Promise<unknown>
}

// The link routes as main registers them: through the channels, with the
// dialog and the browser lent by legacy main.
async function registerLinkRoutes(ipc: {
  ['handle']: (name: string, listener: never) => void
}): Promise<void> {
  const electron = await import('electron')
  const { linkRoutes } = await import('../../../src/Modules/Links/index')
  const { linkPortsOf } = await import('../../../src/App/MainProcess/Links/linkPortsOf')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const { t } = await import('../../../src/App/MainProcess/Locale/t')
  const legacy = {
    mail: {
      windowOf: (sender: unknown): unknown =>
        electron.BrowserWindow.fromWebContents(sender as never) ?? undefined,
      showMessageBox: async (parent: unknown, options: object): Promise<unknown> =>
        electron.dialog.showMessageBox(parent as never, options as never),
      openExternal: async (url: string): Promise<void> => electron.shell.openExternal(url)
    },
    translate: t
  }
  const host = {
    listen: (name: string, listener: unknown): void => {
      ipc.handle(name, listener as never)
    }
  }
  registerChannels(host, linkRoutes(linkPortsOf(legacy as never)), () => undefined)
}

// The routes answer a Result now; the suite reads the answer as it was.
const legacyAnswerOf = (answer: unknown): unknown => {
  const answered = answer as { ok: boolean; ['value']?: string; error?: string }
  if (!answered.ok) return { error: answered.error }
  return answered.value === 'opened' ? { ok: true } : { canceled: true }
}

export async function openLinkRoutes(): Promise<LinkRoutes> {
  const world = freshElectron({})
  await registerLinkRoutes(world.ipcMain)
  const asking = openWindow({})
  const asker =
    (channel: string) =>
    async (url: unknown): Promise<unknown> =>
      legacyAnswerOf(await askChannel(world.ipcMain, channel, { sender: asking.webContents }, url))
  return {
    stage: world.stage,
    askingWindow: asking,
    openClaudeLink: asker('link:openClaude'),
    openLink: asker('link:open')
  }
}

interface MenuGlue {
  readonly installMenu: () => void
  readonly registerMenuIpc: () => void
}

// The menu's channels as main registers them, on this case's ipcMain.
async function loadMenu(): Promise<MenuGlue> {
  const { installMenu } = await import('../../../src/App/MainProcess/AppMenu/installMenu')
  const { appMenuPortsOf } = await import('../../../src/App/MainProcess/AppMenu/appMenuPortsOf')
  const { appMenuRoutes } = await import('../../../src/Modules/AppMenu/index')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const ipc = held.electron.ipcMain
  const host = {
    listen: (name: string, listener: unknown): void => {
      ipc.handle(name, listener as never)
    }
  }
  return {
    installMenu,
    registerMenuIpc: (): void => {
      registerChannels(host, appMenuRoutes(appMenuPortsOf()), () => undefined)
    }
  }
}

interface MenuRow {
  readonly label?: string
  readonly role?: string
  readonly submenu?: readonly MenuRow[]
  readonly click?: (row: unknown, window: unknown) => unknown
}

const rowsOf = (rows: readonly MenuRow[]): MenuRow[] =>
  rows.flatMap((row) => [row, ...rowsOf(row.submenu ?? [])])

const menuRowsOf = (stage: Stage): MenuRow[] => rowsOf((stage.menus.at(-1) ?? []) as MenuRow[])

export interface IssueRoutes extends Desk {
  // The window that has focus when the menu is clicked with none.
  readonly focusedWindow: unknown
  // Report an Issue from a page, with what the page sends.
  reportFromPage: (payload?: unknown) => Promise<void>
  // Help ▸ Report an Issue, clicked from the window given, or from none.
  reportFromMenu: (clickedFrom?: unknown) => Promise<void>
}

export async function openIssueRoutes(): Promise<IssueRoutes> {
  const world = freshElectron({})
  const glue = await loadMenu()
  glue.registerMenuIpc()
  glue.installMenu()
  const asking = openWindow({})
  const focused = openWindow({})
  focused.focus()
  const reportRow = menuRowsOf(world.stage).find((row) => row.label === 'menu.help.reportIssue')
  return {
    stage: world.stage,
    askingWindow: asking,
    focusedWindow: focused,
    reportFromPage: async (payload): Promise<void> => {
      await askChannel(world.ipcMain, 'app:reportIssue', { sender: asking.webContents }, payload)
    },
    reportFromMenu: async (clickedFrom): Promise<void> => {
      await reportRow?.click?.({}, clickedFrom)
      // The click no longer hands back the report's work: Electron ignores it.
      await new Promise((resolve) => {
        setImmediate(resolve)
      })
    }
  }
}

function withPlatform(platform: string, run: () => void): void {
  const original = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { ['value']: platform, configurable: true })
  try {
    run()
  } finally {
    if (original) Object.defineProperty(process, 'platform', original)
  }
}

export interface AppMenu {
  // Every role anywhere in the application menu.
  readonly roles: readonly string[]
  // The macOS user defaults written while the menu was installed.
  readonly userDefaults: readonly string[]
  // How many times DevTools were toggled for a page that asked for them.
  askDevTools: () => Promise<number>
}

export async function installAppMenu(isPackaged: boolean, platform: string): Promise<AppMenu> {
  const world = freshElectron({ isPackaged })
  const glue = await loadMenu()
  glue.registerMenuIpc()
  withPlatform(platform, glue.installMenu)
  const asking = openWindow({})
  return {
    roles: menuRowsOf(world.stage).flatMap((row) => (row.role === undefined ? [] : [row.role])),
    userDefaults: world.stage.userDefaults,
    askDevTools: async (): Promise<number> => {
      await askChannel(world.ipcMain, 'app:toggleDevTools', { sender: asking.webContents })
      return asking.webContents.devToolsToggles
    }
  }
}
