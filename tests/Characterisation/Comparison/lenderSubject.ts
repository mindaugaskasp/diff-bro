// The one file that knows what the Comparison module is lent by main:
// Electron's dialogs over the asking window, the clipboard's file flavours,
// the person's size limits and the catalogue's words. The suite beside it is
// frozen through the conversion; only these bindings move.
//
// Electron is a stand-in that records what it was asked; the catalogue
// answers a key with itself. Files read are made for each case under the
// OS's temporary directory.
import { vi } from 'vitest'
import { composePreload } from '../../../src/App/WindowApi/composePreload'
import { legacyComparisonApi } from '../../../src/App/WindowApi/Comparison/legacyComparisonApi'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>

interface Asked {
  readonly dialog: string
  readonly parent: unknown
  readonly options: Fields
}

interface ShownWindow {
  readonly name: string
  readonly webContents: object
}

interface World {
  profile: string
  // What the next open or save dialog answers.
  picked: Fields
  // The button pressed on a question.
  pressed: number
  sizeLimitsMb: Fields | undefined
  readonly windows: ShownWindow[]
  readonly asked: Asked[]
  // What main told a window without being asked, as "window channel".
  readonly told: string[]
  // The clipboard's flavours: text and bytes by format.
  readonly clipboardText: Map<string, string>
  readonly clipboardBytes: Map<string, Buffer>
  readonly handlers: Map<string, Listener>
}

export const world: World = {
  profile: '',
  picked: { canceled: true, filePaths: [] },
  pressed: 1,
  sizeLimitsMb: undefined,
  windows: [],
  asked: [],
  told: [],
  clipboardText: new Map(),
  clipboardBytes: new Map(),
  handlers: new Map()
}

// One clipboard item holding every flavour, a text one as its UTF-8 bytes.
function heldItem(): object {
  const held = new Map<string, Buffer>(world.clipboardBytes)
  for (const [format, text] of world.clipboardText) held.set(format, Buffer.from(text, 'utf8'))
  return {
    types: [...held.keys()],
    ['getType']: (type: string): Promise<Blob> =>
      Promise.resolve(new Blob([new Uint8Array(held.get(type) ?? [])]))
  }
}

function recordAsked(dialog: string, given: readonly unknown[]): void {
  const [parent, options] = given.length > 1 ? given : [null, given[0]]
  world.asked.push({ dialog, parent, options: (options ?? {}) as Fields })
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere')
  },
  ['BrowserWindow']: {
    fromWebContents: (contents: unknown): unknown =>
      world.windows.find((open) => open.webContents === contents) ?? null,
    ['getAllWindows']: (): ShownWindow[] => world.windows
  },
  clipboard: {
    read: (): Promise<object[]> => Promise.resolve([heldItem()])
  },
  dialog: {
    showOpenDialog: async (...given: unknown[]): Promise<Fields> => {
      recordAsked('open', given)
      return Promise.resolve(world.picked)
    },
    showSaveDialog: async (...given: unknown[]): Promise<Fields> => {
      recordAsked('save', given)
      return Promise.resolve(world.picked)
    },
    showMessageBox: async (...given: unknown[]): Promise<Fields> => {
      recordAsked('question', given)
      return Promise.resolve({ response: world.pressed })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { settings: (): Fields => ({ fileSizeLimitsMb: world.sizeLimitsMb }) }
}))

// The person's paste is main's to see; these suites read the clipboard as if it was just pressed.
vi.mock('../../../src/App/MainProcess/Comparison/pasteGestures', () => ({
  PASTE_GESTURES: { watch: (): void => undefined, hasFreshPaste: (): boolean => true }
}))

// The catalogue is not this suite's: a key is answered with itself and its arguments.
vi.mock('../../../src/App/MainProcess/Locale/t', () => ({
  t: (key: string, args?: unknown): string =>
    args === undefined ? key : `${key} ${JSON.stringify(args)}`
}))

export interface Desk {
  pick(side: string, from: object): Promise<unknown>
  pickPair(from: object): Promise<unknown>
  exportText(asked: Fields, from: object): Promise<unknown>
  allowDrop(path: string): Promise<void>
  read(path: string, from: object): Promise<unknown>
  clipboardFiles(from: object): Promise<unknown>
}

// A fresh main process over a profile: nothing vouched for.
export async function openDesk(profile: string): Promise<Desk> {
  vi.resetModules()
  Object.assign(world, {
    profile,
    picked: { canceled: true, filePaths: [] },
    pressed: 1,
    sizeLimitsMb: undefined
  })
  for (const kept of [world.windows, world.asked, world.told]) kept.length = 0
  for (const kept of [world.clipboardText, world.clipboardBytes, world.handlers]) kept.clear()
  const { COMPARISON: comparison } =
    await import('../../../src/App/MainProcess/Comparison/comparison')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, comparison.routes, (): void => undefined)
  const apiFrom = (from: object): ReturnType<typeof legacyComparisonApi> =>
    legacyComparisonApi(
      composePreload(async (channel, request) =>
        Promise.resolve(world.handlers.get(channel)?.({ sender: from }, request))
      )
    )
  return {
    pick: async (side, from) => apiFrom(from).openFile(side),
    pickPair: async (from) => apiFrom(from).openFilePair(),
    exportText: async (asked, from) => apiFrom(from).exportDiffFile(asked),
    allowDrop: async (path): Promise<void> => {
      await world.handlers.get('file:allowDropPath')?.({ sender: {} }, { path })
    },
    read: async (path, from) => apiFrom(from).readFile(path),
    clipboardFiles: async (from) => apiFrom(from).readClipboardFiles()
  }
}

export function openWindow(name: string): ShownWindow {
  const send = (channel: string): void => {
    world.told.push(`${name} ${channel}`)
  }
  const made = { name, webContents: { page: name, send } }
  world.windows.push(made)
  return made
}
