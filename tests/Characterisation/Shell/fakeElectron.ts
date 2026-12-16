// The rest of Electron the main process's glue touches, recording what it was
// asked. A platform object's methods read `this`, as they do in Electron.
import {
  browserWindowFake,
  type Emitter,
  type Fields,
  type Listener,
  forgetWindows
} from './fakeWindow'

// A message box's options, under Electron's own names.
interface ConfirmOptions {
  readonly detail?: unknown
  readonly [option: string]: unknown
}

interface Confirmation {
  // The window the box is attached to.
  readonly parent: unknown
  readonly options: ConfirmOptions
}

export interface Stage {
  // The index of the button the person presses on a confirmation.
  pressed: number
  readonly confirmations: Confirmation[]
  // URLs handed to the OS.
  readonly opened: string[]
  // Confirmations and openings, in the order they happened.
  readonly events: string[]
  readonly userDefaults: string[]
  // Each user default written, as `<key>:<type>`.
  readonly userDefaultTypes: string[]
  // Each application menu built, as its template.
  readonly menus: unknown[]
  // Each menu installed as the application menu, as its template.
  readonly installed: unknown[]
  // Each menu popped up: its template and where.
  readonly popups: { readonly template: unknown; readonly options: unknown }[]
  // What the person picks in a folder dialog.
  folderPick: { readonly ['canceled']: boolean; readonly filePaths: readonly string[] }
  // Each folder dialog shown.
  readonly folderDialogs: Confirmation[]
  // Paths handed to the file manager: `show <path>` or `open <path>`.
  readonly revealed: string[]
}

interface SessionFake {
  readonly webRequest: {
    beforeRequest: Listener | null
    onBeforeRequest(listener: Listener): void
  }
  permissionAsker: Listener | null
  setPermissionRequestHandler(listener: Listener): void
  setPermissionCheckHandler(listener: Listener): void
  setDevicePermissionHandler(listener: Listener): void
  on(event: string, listener: Listener): void
  setSpellCheckerEnabled(enable: boolean): void
  setSpellCheckerLanguages(languages: readonly string[]): void
  setSpellCheckerDictionaryDownloadURL(url: string): void
}

interface LoginItem {
  readonly openAtLogin?: unknown
  readonly args?: unknown
}

interface AppFake extends Emitter {
  readonly isPackaged: boolean
  readonly commandLine: {
    readonly switches: string[]
    appendSwitch(name: string): void
    hasSwitch(name: string): boolean
  }
  readonly calls: string[]
  // Folders by Electron's name for them; any other answers a profile that is not there.
  readonly folders: Map<string, string>
  // Folders Electron cannot name, so asking throws.
  readonly unnamedFolders: Set<string>
  readonly focusOptions: unknown[]
  readonly loginItemWrites: LoginItem[]
  // What the OS says of the login item; unset, it echoes the last write.
  loginItemAnswer: LoginItem | null
  hardwareAccelerationOffs: number
  disableHardwareAcceleration(): void
  ['getVersion'](): string
  ['getPath'](name?: string): string
  on(channel: string, listener?: Listener): void
  focus(options?: unknown): void
  quit(): void
  setLoginItemSettings(settings: LoginItem): void
  ['getLoginItemSettings'](): LoginItem
}

interface IpcMainFake {
  readonly handlers: Map<string, Listener>
  ['handle'](channel: string, listener: Listener): void
  on(channel: string, listener: Listener): void
}

// No profile exists here, so a window's saved state is never found.
const PROFILE = '/nonexistent/diffbro-characterisation-profile'

const sessionOf = (): SessionFake => ({
  webRequest: {
    beforeRequest: null,
    onBeforeRequest(listener): void {
      this.beforeRequest = listener
    }
  },
  permissionAsker: null,
  setPermissionRequestHandler(listener): void {
    this.permissionAsker = listener
  },
  setPermissionCheckHandler: (): void => undefined,
  setDevicePermissionHandler: (): void => undefined,
  on: (): void => undefined,
  setSpellCheckerEnabled: (): void => undefined,
  setSpellCheckerLanguages: (): void => undefined,
  setSpellCheckerDictionaryDownloadURL: (): void => undefined
})

const commandLineOf = (): AppFake['commandLine'] => ({
  switches: [],
  appendSwitch(name): void {
    this.switches.push(name)
  },
  hasSwitch(name): boolean {
    return this.switches.includes(name)
  }
})

const appOf = (isPackaged: boolean): AppFake => ({
  isPackaged,
  commandLine: commandLineOf(),
  calls: [],
  listeners: new Map(),
  folders: new Map(),
  unnamedFolders: new Set(),
  focusOptions: [],
  loginItemWrites: [],
  loginItemAnswer: null,
  hardwareAccelerationOffs: 0,
  disableHardwareAcceleration(): void {
    this.hardwareAccelerationOffs += 1
  },
  ['getVersion'](): string {
    return this.isPackaged ? '9.9.9' : '9.9.9-dev'
  },
  ['getPath'](name): string {
    if (name !== undefined && this.unnamedFolders.has(name)) throw new Error(`no folder ${name}`)
    return (name === undefined ? undefined : this.folders.get(name)) ?? PROFILE
  },
  on(channel, listener): void {
    this.calls.push(`on ${channel}`)
    if (listener) this.listeners.set(channel, [...(this.listeners.get(channel) ?? []), listener])
  },
  focus(options): void {
    this.calls.push('focus')
    this.focusOptions.push(options)
  },
  quit(): void {
    this.calls.push('quit')
  },
  setLoginItemSettings(settings): void {
    this.loginItemWrites.push(settings)
  },
  ['getLoginItemSettings'](): LoginItem {
    return this.loginItemAnswer ?? this.loginItemWrites.at(-1) ?? { openAtLogin: false }
  }
})

const ipcMainOf = (): IpcMainFake => ({
  handlers: new Map(),
  ['handle'](channel, listener): void {
    this.handlers.set(channel, listener)
  },
  on(channel, listener): void {
    this.handlers.set(channel, listener)
  }
})

interface Area {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface DisplayFake {
  readonly ['workArea']: Area
  readonly bounds: Area
  readonly scaleFactor: number
}

export const displayAt = (area: Area): DisplayFake => ({
  workArea: area,
  bounds: area,
  scaleFactor: 2
})

const DISPLAY = displayAt({ x: 0, y: 0, width: 1440, height: 900 })

interface ScreenFake {
  displays: DisplayFake[]
  primary: DisplayFake
  cursor: { readonly x: number; readonly y: number }
  ['getAllDisplays'](): DisplayFake[]
  ['getPrimaryDisplay'](): DisplayFake
  ['getCursorScreenPoint'](): { readonly x: number; readonly y: number }
}

const screenOf = (): ScreenFake => ({
  displays: [DISPLAY],
  primary: DISPLAY,
  cursor: { x: 10, y: 10 },
  ['getAllDisplays'](): DisplayFake[] {
    return this.displays
  },
  ['getPrimaryDisplay'](): DisplayFake {
    return this.primary
  },
  ['getCursorScreenPoint'](): { readonly x: number; readonly y: number } {
    return this.cursor
  }
})

interface ShortcutsFake {
  // The bindings the OS holds for the app, each with what it calls.
  readonly bound: Map<string, Listener>
  // Bindings another app already holds.
  readonly taken: Set<string>
  // What was asked, in order: `register <binding>`, `unregister <binding>`, `unregisterAll`.
  readonly asked: string[]
  ['register'](accelerator: string, listener: Listener): boolean
  unregister(accelerator: string): void
  unregisterAll(): void
}

const shortcutsOf = (): ShortcutsFake => ({
  bound: new Map(),
  taken: new Set(),
  asked: [],
  ['register'](accelerator, listener): boolean {
    this.asked.push(`register ${accelerator}`)
    if (this.taken.has(accelerator)) return false
    this.bound.set(accelerator, listener)
    return true
  },
  unregister(accelerator): void {
    this.asked.push(`unregister ${accelerator}`)
    this.bound.delete(accelerator)
  },
  unregisterAll(): void {
    this.asked.push('unregisterAll')
    this.bound.clear()
  }
})

export interface TrayFake extends Emitter {
  readonly image: unknown
  readonly menus: unknown[]
  readonly tips: string[]
  isDestroyed: boolean
  setToolTip(tip: string): void
  setContextMenu(menu: unknown): void
  on(channel: string, listener: Listener): void
  destroy(): void
}

const trayOf = (image: unknown): TrayFake => ({
  image,
  listeners: new Map(),
  menus: [],
  tips: [],
  isDestroyed: false,
  setToolTip(tip): void {
    this.tips.push(tip)
  },
  setContextMenu(menu): void {
    this.menus.push(menu)
  },
  on(channel, listener): void {
    this.listeners.set(channel, [...(this.listeners.get(channel) ?? []), listener])
  },
  destroy(): void {
    this.isDestroyed = true
  }
})

// Electron's Tray: `new` makes a recording tray, so it is a function that can
// be constructed, not an arrow.
function trayClassOf(trays: TrayFake[]): (image: unknown) => TrayFake {
  return function constructTray(image: unknown): TrayFake {
    const made = trayOf(image)
    trays.push(made)
    return made
  }
}

const nativeImageFake = {
  createFromBuffer: (buffer: Uint8Array): { readonly bytes: number } => ({
    bytes: buffer.length
  })
}

const newStage = (): Stage => ({
  pressed: 0,
  confirmations: [],
  opened: [],
  events: [],
  userDefaults: [],
  userDefaultTypes: [],
  menus: [],
  installed: [],
  popups: [],
  folderPick: { canceled: true, filePaths: [] },
  folderDialogs: [],
  revealed: []
})

function outwardOf(stage: Stage): Fields {
  return {
    dialog: {
      showMessageBox: async (
        parent: unknown,
        options: ConfirmOptions
      ): Promise<{ response: number }> => {
        stage.confirmations.push({ parent, options })
        stage.events.push('confirm')
        return Promise.resolve({ response: stage.pressed })
      },
      showOpenDialog: async (
        parent: unknown,
        options: ConfirmOptions
      ): Promise<Stage['folderPick']> => {
        stage.folderDialogs.push({ parent, options })
        return Promise.resolve(stage.folderPick)
      }
    },
    shell: {
      openExternal: async (url: string): Promise<void> => {
        stage.opened.push(url)
        stage.events.push(`open ${url}`)
        return Promise.resolve()
      },
      showItemInFolder: (path: string): void => {
        stage.revealed.push(`show ${path}`)
      },
      openPath: async (path: string): Promise<string> => {
        stage.revealed.push(`open ${path}`)
        return Promise.resolve('')
      }
    },
    systemPreferences: {
      setUserDefault: (key: string, kind: string, setting: unknown): void => {
        stage.userDefaults.push(`${key}=${String(setting)}`)
        stage.userDefaultTypes.push(`${key}:${kind}`)
      }
    }
  }
}

interface MenuFake {
  readonly template: unknown
  popup(options: unknown): void
}

const menuOf = (stage: Stage): Fields => ({
  buildFromTemplate: (template: unknown): MenuFake => {
    stage.menus.push(template)
    return {
      template,
      popup(options): void {
        stage.popups.push({ template: this.template, options })
      }
    }
  },
  setApplicationMenu: (menu: MenuFake): void => {
    stage.installed.push(menu.template)
  }
})

export interface FakeElectronWorld {
  readonly stage: Stage
  readonly app: AppFake
  readonly session: { readonly defaultSession: SessionFake }
  readonly ipcMain: IpcMainFake
  readonly screen: ScreenFake
  readonly shortcuts: ShortcutsFake
  readonly trays: TrayFake[]
  readonly module: Fields
}

// A fresh Electron: no window, no handler, nothing asked.
export function newElectron(isPackaged: boolean): FakeElectronWorld {
  forgetWindows()
  const stage = newStage()
  const app = appOf(isPackaged)
  const session = { defaultSession: sessionOf() }
  const ipcMain = ipcMainOf()
  const screen = screenOf()
  const shortcuts = shortcutsOf()
  const trays: TrayFake[] = []
  const module = {
    ...outwardOf(stage),
    app,
    session,
    ipcMain,
    ['BrowserWindow']: browserWindowFake,
    ['Menu']: menuOf(stage),
    ['Tray']: trayClassOf(trays),
    nativeImage: nativeImageFake,
    screen,
    globalShortcut: shortcuts
  }
  return { stage, app, session, ipcMain, screen, shortcuts, trays, module }
}

// What a handler answers through its callback, each time it calls it.
export function answersOf(listener: Listener | null, ...given: readonly unknown[]): unknown[] {
  const answers: unknown[] = []
  listener?.(...given, (answer: unknown): void => {
    answers.push(answer)
  })
  return answers
}

export async function askChannel(
  ipcMain: IpcMainFake,
  channel: string,
  ...given: readonly unknown[]
): Promise<unknown> {
  const listener = ipcMain.handlers.get(channel)
  if (!listener) throw new Error(`nothing answers ${channel}`)
  return Promise.resolve(listener(...given))
}
