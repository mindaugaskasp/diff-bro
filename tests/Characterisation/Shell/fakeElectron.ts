// The rest of Electron the main process's glue touches, recording what it was
// asked. A platform object's methods read `this`, as they do in Electron.
import { browserWindowFake, type Fields, type Listener, forgetWindows } from './fakeWindow'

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
  // Each application menu built, as its template.
  readonly menus: unknown[]
}

interface SessionFake {
  readonly webRequest: {
    beforeRequest: Listener | null
    onBeforeRequest(listener: Listener): void
  }
  permissionAsker: Listener | null
  setPermissionRequestHandler(listener: Listener): void
}

interface AppFake {
  readonly isPackaged: boolean
  readonly commandLine: {
    readonly switches: string[]
    appendSwitch(name: string): void
    hasSwitch(name: string): boolean
  }
  readonly calls: string[]
  hardwareAccelerationOffs: number
  disableHardwareAcceleration(): void
  ['getVersion'](): string
  ['getPath'](): string
  on(channel: string): void
  focus(): void
  quit(): void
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
  }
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
  hardwareAccelerationOffs: 0,
  disableHardwareAcceleration(): void {
    this.hardwareAccelerationOffs += 1
  },
  ['getVersion'](): string {
    return this.isPackaged ? '9.9.9' : '9.9.9-dev'
  },
  ['getPath'](): string {
    return PROFILE
  },
  on(channel): void {
    this.calls.push(`on ${channel}`)
  },
  focus(): void {
    this.calls.push('focus')
  },
  quit(): void {
    this.calls.push('quit')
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

const DISPLAY = {
  ['workArea']: { x: 0, y: 0, width: 1440, height: 900 },
  bounds: { x: 0, y: 0, width: 1440, height: 900 },
  scaleFactor: 2
}

const screenFake = {
  ['getAllDisplays']: (): object[] => [DISPLAY],
  ['getPrimaryDisplay']: (): object => DISPLAY,
  ['getCursorScreenPoint']: (): object => ({ x: 10, y: 10 })
}

const globalShortcutFake = {
  ['register']: (): boolean => true,
  unregister: (): void => undefined,
  unregisterAll: (): void => undefined
}

const newStage = (): Stage => ({
  pressed: 0,
  confirmations: [],
  opened: [],
  events: [],
  userDefaults: [],
  menus: []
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
      }
    },
    shell: {
      openExternal: async (url: string): Promise<void> => {
        stage.opened.push(url)
        stage.events.push(`open ${url}`)
        return Promise.resolve()
      }
    },
    systemPreferences: {
      setUserDefault: (key: string, _kind: string, setting: unknown): void => {
        stage.userDefaults.push(`${key}=${String(setting)}`)
      }
    }
  }
}

const menuOf = (stage: Stage): Fields => ({
  buildFromTemplate: (template: unknown): object => {
    stage.menus.push(template)
    return { popup: (): void => undefined }
  },
  setApplicationMenu: (): void => undefined
})

export interface FakeElectronWorld {
  readonly stage: Stage
  readonly app: AppFake
  readonly session: { readonly defaultSession: SessionFake }
  readonly ipcMain: IpcMainFake
  readonly module: Fields
}

// A fresh Electron: no window, no handler, nothing asked.
export function newElectron(isPackaged: boolean): FakeElectronWorld {
  forgetWindows()
  const stage = newStage()
  const app = appOf(isPackaged)
  const session = { defaultSession: sessionOf() }
  const ipcMain = ipcMainOf()
  const module = {
    ...outwardOf(stage),
    app,
    session,
    ipcMain,
    ['BrowserWindow']: browserWindowFake,
    ['Menu']: menuOf(stage),
    screen: screenFake,
    globalShortcut: globalShortcutFake
  }
  return { stage, app, session, ipcMain, module }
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
