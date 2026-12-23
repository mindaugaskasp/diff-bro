// The one file that knows where a launch's argv becomes a message for the
// renderer: the terminal command and git's mergetool as main starts them, the
// queue a command waits in for the renderer, and the paths it vouches for.
// The suite beside it is frozen through the conversion; only these bindings
// move.
//
// Electron, the main window, the read gate, the log and the catalogue are
// stand-ins. git is never run: the Merge module's launch, revision reader and
// sweep answer as the suite scripts them. The home folder is a made-up one.
import { syncBuiltinESMExports } from 'node:module'
import os from 'node:os'
import { vi } from 'vitest'
import type * as CliIndex from '../../../src/Modules/Cli/index'
import type * as MergeIndex from '../../../src/Modules/Merge/index'

type Fields = Readonly<Record<string, unknown>>
type Listener = (...given: readonly unknown[]) => unknown

export const HOME = '/srv/people/jane'

export interface Page {
  readonly sent: unknown[][]
  isGone: boolean
  send(channel: string, ...given: unknown[]): void
  isDestroyed(): boolean
}

interface World {
  isPackaged: boolean
  // The main window ensureMainWindow hands back, or none.
  hasWindow: boolean
  // The button pressed on a confirmation.
  pressed: number
  clipboardText: string
  // What the Merge module answers.
  launched: Fields
  revisionFile: Fields | Error
  // Everything asked of the outside, in order: `focus`, `allow <path>`,
  // `log <message> <context>`, `stderr <line>`, `fileAt …`, `launch …`, `sweep`.
  readonly events: string[]
  readonly confirmations: Fields[]
  readonly listeners: Map<string, Listener[]>
  mergePorts: Fields | null
  cliPorts: Fields | null
}

export const world: World = {
  isPackaged: true,
  hasWindow: true,
  pressed: 0,
  clipboardText: '',
  launched: { kind: 'released' },
  revisionFile: { error: 'not-a-repo' },
  events: [],
  confirmations: [],
  listeners: new Map(),
  mergePorts: null,
  cliPorts: null
}

const listen = (channel: string, listener: Listener): void => {
  world.listeners.set(channel, [...(world.listeners.get(channel) ?? []), listener])
}

vi.mock('electron', () => ({
  app: {
    get isPackaged(): boolean {
      return world.isPackaged
    },
    ['getPath']: (name: string): string => (name === 'exe' ? '/opt/diffbro/diffbro' : '/elsewhere'),
    ['getAppPath']: (): string => '/repo/diff-bro',
    on: (event: string, listener: Listener): void => {
      listen(`app ${event}`, listener)
    }
  },
  ipcMain: {
    on: (channel: string, listener: Listener): void => {
      listen(channel, listener)
    }
  },
  clipboard: { ['readText']: (): Promise<string> => Promise.resolve(world.clipboardText) },
  dialog: {
    showMessageBox: async (options: Fields): Promise<Fields> => {
      world.confirmations.push(options)
      return Promise.resolve({ response: world.pressed })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Window/ensureMainWindow', () => ({
  ensureMainWindow: (): unknown =>
    world.hasWindow
      ? {
          focus: (): void => {
            world.events.push('focus')
          }
        }
      : null
}))

vi.mock('../../../src/App/MainProcess/Comparison/comparison', () => ({
  COMPARISON: {
    allowPath: (path: unknown): void => {
      world.events.push(`allow ${String(path)}`)
    }
  }
}))

vi.mock('../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (record: Fields): void => {
    world.events.push(`log ${JSON.stringify(record)}`)
  }
}))

// The catalogue is not this suite's: a key is answered with itself.
vi.mock('../../../src/App/MainProcess/Locale/t', () => ({ t: (key: string): string => key }))

// The Merge module as started, with git's part answered by the suite.
vi.mock('../../../src/Modules/Merge/index', async (importOriginal) => {
  const original = await importOriginal<typeof MergeIndex>()
  return {
    ...original,
    startMerge: (ports: Fields): object => {
      world.mergePorts = ports
      return {
        routes: [],
        launch: async (merged: string): Promise<Fields> => {
          world.events.push(`launch ${merged}`)
          return Promise.resolve(world.launched)
        },
        fileAt: async (side: Fields, folder: string): Promise<Fields> => {
          world.events.push(`fileAt ${JSON.stringify(side)} ${folder}`)
          const answer = world.revisionFile
          return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)
        },
        sweepLeftovers: (): number => {
          world.events.push('sweep')
          return 0
        }
      }
    }
  }
})

// The Cli module as started, its ports kept for the suite to ask.
vi.mock('../../../src/Modules/Cli/index', async (importOriginal) => {
  const original = await importOriginal<typeof CliIndex>()
  return {
    ...original,
    startCli: (ports: Fields): unknown => {
      world.cliPorts = ports
      return original.startCli(ports as never)
    }
  }
})

export interface Routing {
  readonly routeOpenWith: (files: unknown) => void
  readonly routeCliArgv: (argv: unknown, cwd?: unknown, carried?: unknown) => void
  readonly registerCliIpc: () => void
}

const held: { restores: (() => void)[] } = { restores: [] }

function captureStderr(): void {
  const spy = vi.spyOn(process.stderr, 'write').mockImplementation((text: unknown) => {
    world.events.push(`stderr ${String(text)}`)
    return true
  })
  held.restores.push(() => {
    spy.mockRestore()
  })
}

function fakeHome(): void {
  vi.spyOn(os, 'homedir').mockReturnValue(HOME)
  syncBuiltinESMExports()
  held.restores.push(() => {
    vi.mocked(os.homedir).mockRestore()
    syncBuiltinESMExports()
  })
}

export interface Start {
  readonly isPackaged?: boolean
  // process.argv as the launch had it, for a dev run's entry script.
  readonly argv?: readonly string[]
}

function stubArgv(argv: readonly string[]): void {
  const original = process.argv
  process.argv = [...argv]
  held.restores.push(() => {
    process.argv = original
  })
}

// A fresh main process: nothing delivered, no renderer listening.
export async function startRouting(start: Start = {}): Promise<Routing> {
  vi.resetModules()
  Object.assign(world, {
    isPackaged: start.isPackaged ?? true,
    hasWindow: true,
    pressed: 0,
    clipboardText: '',
    launched: { kind: 'released' },
    revisionFile: { error: 'not-a-repo' },
    mergePorts: null,
    cliPorts: null
  })
  world.events.length = 0
  world.confirmations.length = 0
  world.listeners.clear()
  stubArgv(start.argv ?? ['/opt/diffbro/diffbro'])
  captureStderr()
  fakeHome()
  const { CLI_ROUTE: route } = await import('../../../src/App/MainProcess/Cli/cliRoute')
  // Main's IPC adapter now hands the renderer's first word to the route.
  return {
    routeOpenWith: route.routeOpenWith,
    routeCliArgv: route.routeCliArgv,
    registerCliIpc: (): void => {
      listen('cli:ready', (event: unknown) => {
        route.rendererReady((event as { readonly sender: unknown }).sender)
      })
      route.keepLeftoversSwept()
    }
  }
}

export function closeRouting(): void {
  for (const restore of held.restores.splice(0).toReversed()) restore()
}

export function newPage(): Page {
  return {
    sent: [],
    isGone: false,
    send(channel, ...given): void {
      this.sent.push([channel, ...given])
    },
    isDestroyed(): boolean {
      return this.isGone
    }
  }
}

// The renderer says it is listening.
export function rendererReady(page: Page): void {
  for (const listener of world.listeners.get('cli:ready') ?? []) listener({ sender: page })
}

export function quitApp(): void {
  for (const listener of world.listeners.get('app will-quit') ?? []) listener()
}

// What the renderer was sent, command by command.
export const commandsSent = (page: Page): unknown[] =>
  page.sent.filter(([channel]) => channel === 'cli:command').map(([, command]) => command)

// The events of a kind, without their prefix.
export const eventsOf = (kind: string): string[] =>
  world.events
    .filter((event) => event.startsWith(`${kind} `))
    .map((event) => event.slice(kind.length + 1))

const portOf = (ports: Fields | null, name: string): (() => unknown) =>
  (ports?.[name] ?? ((): unknown => undefined)) as () => unknown

export const mergePort = (name: string): unknown => portOf(world.mergePorts, name)()
export const cliPort = (name: string): unknown => portOf(world.cliPorts, name)()

export async function settle(): Promise<void> {
  for (let turn = 0; turn < 10; turn += 1) {
    await new Promise((resolve) => {
      setImmediate(resolve)
    })
  }
}
