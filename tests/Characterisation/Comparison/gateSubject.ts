// The one file that knows where files are served to a window: the read gate
// and what vouches for a path, reading a file as text, a workbook or a
// streamed descriptor, the one write the app makes of a window's text, and
// the streamed comparison's sessions. The suites beside it are frozen
// through the conversion; only these bindings move.
//
// Electron's dialogs and the clipboard are a script; the profile is a folder
// made for each case.
import { vi } from 'vitest'
import { composePreload } from '../../../src/App/WindowApi/composePreload'
import { legacyComparisonApi } from '../../../src/App/WindowApi/Comparison/legacyComparisonApi'
import { type Run, runsOf } from './coreSubject'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: readonly unknown[]) => unknown

interface Script {
  // What the open and save dialogs answer: a path, or null when closed.
  openPath: string | null
  savePath: string | null
  // What the person answers when asked about a large file.
  shouldLoadLarge: boolean
  // The size limits the person set, in megabytes a file type.
  sizeLimitsMb: Fields | undefined
  // The files a file manager put on the clipboard.
  clipboardPaths: string[]
  readonly dialogs: Fields[]
  // Each time the person was asked about a large file.
  readonly prompts: Fields[]
  // What main told the asking window without being asked.
  readonly told: string[]
}

interface World {
  profile: string
  script: Script
  handlers: Map<string, Listener>
}

const newScript = (): Script => ({
  openPath: null,
  savePath: null,
  shouldLoadLarge: true,
  sizeLimitsMb: undefined,
  clipboardPaths: [],
  dialogs: [],
  prompts: [],
  told: []
})

const ASKING_PAGE = {
  send: (name: string): void => {
    world.script.told.push(name)
  }
}

const world: World = { profile: '', script: newScript(), handlers: new Map() }

function pickedAnswer(path: string | null, field: 'filePaths' | 'filePath'): Fields {
  if (path === null) return { canceled: true, filePaths: [] }
  return { canceled: false, [field]: field === 'filePaths' ? [path] : path }
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (name: string): string => (name === 'userData' ? world.profile : '/nowhere')
  },
  ['BrowserWindow']: {
    fromWebContents: (): object => ({ id: 1 }),
    // Main now finds the asking window among those open, by its page.
    ['getAllWindows']: (): object[] => [{ id: 1, webContents: ASKING_PAGE }]
  },
  clipboard: { read: (): Promise<object[]> => Promise.resolve([]) },
  ipcMain: {
    handle: (channel: string, listener: Listener): void => {
      world.handlers.set(channel, listener)
    }
  },
  dialog: {
    showOpenDialog: (_window: unknown, options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.openPath, 'filePaths'))
    },
    showSaveDialog: (_window: unknown, options: Fields): Promise<Fields> => {
      world.script.dialogs.push(options)
      return Promise.resolve(pickedAnswer(world.script.savePath, 'filePath'))
    },
    showMessageBox: (_window: unknown, options: Fields): Promise<Fields> => {
      world.script.prompts.push(options)
      return Promise.resolve({ response: world.script.shouldLoadLarge ? 0 : 1 })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { settings: (): Fields => ({ fileSizeLimitsMb: world.script.sizeLimitsMb }) }
}))

// The person's paste is main's to see; these suites read the clipboard as if it was just pressed.
vi.mock('../../../src/App/MainProcess/Comparison/pasteGestures', () => ({
  PASTE_GESTURES: { watch: (): void => undefined, hasFreshPaste: (): boolean => true }
}))

vi.mock('../../../src/Modules/Clipboard/index', async (original) => ({
  ...(await original<object>()),
  clipboardFilePaths: (): string[] => world.script.clipboardPaths
}))

// What reading a file comes to: the file, a refusal with what is known of
// it, or null when the person declined a large one.
type Served = Fields | null

function servedOf(answer: unknown): Served {
  if (typeof answer !== 'object' || answer === null) return null
  const { error, ...rest } = answer as Fields
  return error === undefined ? rest : { refusal: error, ...rest }
}

export interface Stream {
  readonly token: string
  readonly runs: Run[]
  readonly additions: number
  readonly deletions: number
  readonly leftLines: number
  readonly rightLines: number
  readonly isApproximate: boolean
  readonly isTruncated: boolean
  readonly maxLines: number
}

export interface Gate {
  readonly profile: string
  readonly script: Script
  // ── what vouches for a path ──
  pick(side: string): Promise<Served>
  allowDrop(path: unknown): Promise<void>
  // A path named on the app's own command line.
  allowCli(path: unknown): void
  mayRead(path: unknown): boolean
  clipboardFiles(): Promise<Served[]>
  // ── reading and writing ──
  // Quietly means without asking anything of the person: a refresh on focus.
  read(path: unknown, isQuiet?: boolean): Promise<Served>
  exportFile(asked: unknown): Promise<Fields>
  // ── the streamed comparison ──
  openStream(leftPath: unknown, rightPath: unknown): Promise<Stream | { refusal: string }>
  streamLines(asked: unknown): Promise<{ lines: string[] } | { refusal: string }>
  closeStream(token: unknown): Promise<void>
}

function exportAnswer(answer: unknown): Fields {
  const { error, canceled: isClosed, ...rest } = answer as Fields
  if (isClosed === true) return { isCancelled: true }
  if (error !== undefined) return { refusal: error }
  return Object.fromEntries(Object.entries(rest).filter(([name]) => name !== 'ok'))
}

const fieldsOf = (asked: unknown): Fields =>
  typeof asked === 'object' && asked !== null ? { ...asked } : {}

// A fresh process over a profile folder: nothing vouched for, no session.
export async function openGate(profile: string): Promise<Gate> {
  vi.resetModules()
  Object.assign(world, { profile, script: newScript(), handlers: new Map() })
  const { COMPARISON: comparison } =
    await import('../../../src/App/MainProcess/Comparison/comparison')
  const { registerChannels } = await import('../../../src/Shared/Ipc/registerChannels')
  const host = {
    listen: (name: string, listener: Listener): void => void world.handlers.set(name, listener)
  }
  registerChannels(host, comparison.routes, (): void => undefined)
  const ask = (channel: string, request: unknown): Promise<unknown> =>
    Promise.resolve(world.handlers.get(channel)?.({ sender: ASKING_PAGE }, request))
  const modules = composePreload(ask)
  const api = legacyComparisonApi(modules)
  return {
    profile,
    script: world.script,
    pick: async (side) => servedOf(await api.openFile(side)),
    allowDrop: async (path): Promise<void> => {
      await ask('file:allowDropPath', { path })
    },
    allowCli: (path): void => {
      comparison.allowPath(path)
    },
    mayRead: (path) => comparison.mayReadPath(path),
    clipboardFiles: async () => (await api.readClipboardFiles()).map(servedOf),
    read: async (path, isQuiet) =>
      servedOf(await api.readFile(path, isQuiet === undefined ? undefined : { quiet: isQuiet })),
    exportFile: async (asked) => exportAnswer(await api.exportDiffFile(asked)),
    openStream: async (leftPath, rightPath): Promise<Stream | { refusal: string }> => {
      const opened = await modules.openStream({ leftPath, rightPath })
      if (!opened.ok) return { refusal: opened.error }
      return { ...opened.value, runs: runsOf(opened.value.runs) }
    },
    streamLines: async (asked): Promise<{ lines: string[] } | { refusal: string }> => {
      const read = await modules.streamedLines(fieldsOf(asked))
      return read.ok ? { lines: read.value } : { refusal: read.error }
    },
    closeStream: async (token): Promise<void> => {
      await modules.closeStream({ token })
    }
  }
}
