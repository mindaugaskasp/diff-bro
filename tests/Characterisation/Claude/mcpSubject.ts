// The one file that knows where `diffbro mcp` is started: the process a Claude
// app launches, which answers newline-delimited JSON-RPC on stdin and stdout.
// The suite beside it is frozen through the conversion; only these bindings
// move.
//
// Electron, the vault and the program launcher are stand-ins: no program is
// ever started, only recorded. stdin is a stream the suite writes to, stdout
// is captured, and the profile is a temporary folder.
import { PassThrough } from 'node:stream'
import { vi } from 'vitest'
import { type Profile, closeProfile, openProfile } from './subject'

type Fields = Readonly<Record<string, unknown>>
type Listener = (...given: readonly unknown[]) => unknown

interface Launch {
  readonly file: unknown
  readonly args: unknown
  readonly hasCallback: boolean
}

interface World {
  profile: Profile
  readonly stores: Map<string, string>
  key: Buffer | null
  isVaultLocked: boolean
  keyReads: number
  hasDock: boolean
  readonly calls: string[]
  readonly listeners: Map<string, Listener[]>
  readonly launches: Launch[]
  readonly opened: unknown[][]
  input: PassThrough
  becomeReady: () => void
  ready: Promise<void>
  readonly security: { beforeRequest: Listener | null; permissionAsker: Listener | null }
}

const readyPair = (): { ready: Promise<void>; becomeReady: () => void } => {
  const pair = { becomeReady: (): void => undefined }
  const ready = new Promise<void>((resolve) => {
    pair.becomeReady = resolve
  })
  return { ready, becomeReady: pair.becomeReady }
}

export const world: World = {
  profile: openProfile(null),
  stores: new Map(),
  key: null,
  isVaultLocked: false,
  keyReads: 0,
  hasDock: true,
  calls: [],
  listeners: new Map(),
  launches: [],
  opened: [],
  input: new PassThrough(),
  ...readyPair(),
  security: { beforeRequest: null, permissionAsker: null }
}

const dock = {
  hide: (): void => {
    world.calls.push('dock hide')
  }
}

vi.mock('electron', () => ({
  app: {
    get dock(): unknown {
      return world.hasDock ? dock : undefined
    },
    ['getPath']: (name: string): string =>
      name === 'userData' ? world.profile.directory : '/elsewhere',
    setPath: (name: string, path: string): void => {
      world.calls.push(`setPath ${name} ${path}`)
    },
    ['getVersion']: (): string => '7.7.7',
    whenReady: async (): Promise<void> => world.ready,
    quit: (): void => {
      world.calls.push('quit')
    },
    on: (event: string, listener: Listener): void => {
      world.calls.push(`on ${event}`)
      world.listeners.set(event, [...(world.listeners.get(event) ?? []), listener])
    }
  },
  session: {
    defaultSession: {
      webRequest: {
        onBeforeRequest: (listener: Listener): void => {
          world.security.beforeRequest = listener
        }
      },
      setPermissionRequestHandler: (listener: Listener): void => {
        world.security.permissionAsker = listener
      },
      setPermissionCheckHandler: (): void => undefined,
      setDevicePermissionHandler: (): void => undefined,
      on: (): void => undefined,
      setSpellCheckerEnabled: (): void => undefined,
      setSpellCheckerLanguages: (): void => undefined,
      setSpellCheckerDictionaryDownloadURL: (): void => undefined
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: {
    existingKey: async (): Promise<Buffer> => {
      world.keyReads += 1
      if (world.isVaultLocked) return Promise.reject(new Error('locked'))
      return world.key ? Promise.resolve(world.key) : Promise.reject(new Error('no key'))
    },
    storeText: (name: string): string | null => world.stores.get(name) ?? null
  }
}))

// A launch that ends at once, answering its callback as Node's does.
const launcher = vi.hoisted(() => ({
  execFile: (file: unknown, args: unknown, callback: unknown): void => {
    world.launches.push({ file, args, hasCallback: typeof callback === 'function' })
    if (typeof callback === 'function') Reflect.apply(callback, undefined, [null, '', ''])
  }
}))
vi.mock('child_process', () => ({ ...launcher, default: launcher }))
vi.mock('node:child_process', () => ({ ...launcher, default: launcher }))

// Main now names no path beside the descriptor, where it passed null; Node
// reads the two alike, and the suite reads it as it was.
const reading = vi.hoisted(() => ({
  createReadStream: (...[path, ...rest]: unknown[]): unknown => {
    world.opened.push([path === '' ? null : path, ...rest])
    return world.input
  }
}))
vi.mock('fs', async (importOriginal) => {
  const original = await importOriginal<Fields>()
  return { ...original, ...reading, default: { ...original, ...reading } }
})
vi.mock('node:fs', async (importOriginal) => {
  const original = await importOriginal<Fields>()
  return { ...original, ...reading, default: { ...original, ...reading } }
})

export interface Launched {
  // Everything written to stdout, line by line.
  readonly written: string[]
  // What console.log, info and warn reach now.
  readonly logged: unknown[][]
  readonly stderr: unknown[][]
}

const held: { restores: (() => void)[]; written: string[]; stderr: unknown[][] } = {
  restores: [],
  written: [],
  stderr: []
}

function stubOn(owner: object, name: string, given: unknown): void {
  const original = Object.getOwnPropertyDescriptor(owner, name)
  Object.defineProperty(owner, name, { ['value']: given, configurable: true, writable: true })
  held.restores.push(() => {
    if (original) Object.defineProperty(owner, name, original)
  })
}

function keepConsole(): void {
  const saved = { ...console }
  held.restores.push(() => {
    Object.assign(console, saved)
  })
  console.error = (...given: unknown[]): void => {
    held.stderr.push(given)
  }
}

function captureStdout(): void {
  const spy = vi.spyOn(process.stdout, 'write').mockImplementation((text: unknown) => {
    held.written.push(String(text))
    return true
  })
  held.restores.push(() => {
    spy.mockRestore()
  })
}

export interface Start {
  readonly platform?: string
  readonly execPath?: string
  readonly hasDock?: boolean
}

function freshWorld(start: Start): void {
  world.profile = openProfile(null)
  world.stores.clear()
  Object.assign(world, {
    key: null,
    isVaultLocked: false,
    keyReads: 0,
    hasDock: start.hasDock ?? true,
    input: new PassThrough(),
    ...readyPair(),
    security: { beforeRequest: null, permissionAsker: null }
  })
  world.calls.length = 0
  world.listeners.clear()
  world.launches.length = 0
  world.opened.length = 0
}

// A fresh `diffbro mcp` process, started as the app's entry starts it.
export async function startMcp(start: Start = {}): Promise<Launched> {
  vi.resetModules()
  freshWorld(start)
  held.written.length = 0
  held.stderr.length = 0
  stubOn(process, 'platform', start.platform ?? 'linux')
  stubOn(process, 'execPath', start.execPath ?? '/usr/lib/diffbro/diffbro')
  stubOn(process, 'stdin', world.input)
  keepConsole()
  captureStdout()
  const { startMcp: launch } = await import('../../../src/App/MainProcess/Claude/startMcp')
  launch()
  return { written: held.written, logged: held.stderr, stderr: held.stderr }
}

export function closeMcp(): void {
  for (const restore of held.restores.splice(0).toReversed()) restore()
  closeProfile(world.profile)
}

const nextTurn = async (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve)
  })

export async function settle(isDone: () => boolean): Promise<void> {
  const until = performance.now() + 2000
  while (!isDone() && performance.now() < until) await nextTurn()
}

export async function becomeReady(): Promise<void> {
  world.becomeReady()
  await settle(() => world.security.beforeRequest !== null)
}

// One line from the Claude app; waits for its reply when one is owed.
export async function send(launched: Launched, line: string, isReplyOwed = true): Promise<void> {
  const before = launched.written.length
  world.input.write(`${line}\n`)
  if (isReplyOwed) await settle(() => launched.written.length > before)
  else for (let turn = 0; turn < 20; turn += 1) await nextTurn()
}

export async function endInput(): Promise<void> {
  world.input.end()
  await settle(() => world.calls.includes('quit'))
}

let nextId = 0

export const requestLine = (method: string, params?: unknown): string => {
  nextId += 1
  return JSON.stringify({ jsonrpc: '2.0', id: nextId, method, params })
}

export const toolLine = (name: string, args: unknown = {}): string =>
  requestLine('tools/call', { name, arguments: args })

export const repliesOf = (launched: Launched): Fields[] =>
  launched.written.map((line) => JSON.parse(line) as Fields)

const fieldsOf = (found: unknown): Fields =>
  typeof found === 'object' && found !== null ? (found as Fields) : {}

// The text a tool's reply carries, parsed where it is JSON.
export function toldOf(reply: Fields | undefined): unknown {
  const content: unknown = fieldsOf(reply?.['result'])['content']
  const first = fieldsOf(Array.isArray(content) ? content[0] : null)
  const text = typeof first['text'] === 'string' ? first['text'] : ''
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

// Whether a tool's reply says it refused.
export const isRefusal = (reply: Fields): boolean => fieldsOf(reply['result'])['isError'] === true

export function emitApp(event: string, ...given: readonly unknown[]): void {
  for (const listener of world.listeners.get(event) ?? []) listener(...given)
}

// What the kill switch answers a request for a URL.
export function requestAnswer(url: string): unknown {
  const answers: unknown[] = []
  world.security.beforeRequest?.({ url }, (answer: unknown) => answers.push(answer))
  return answers[0]
}

export function permissionAnswer(): unknown {
  const answers: unknown[] = []
  world.security.permissionAsker?.({}, 'media', (answer: unknown) => answers.push(answer))
  return answers[0]
}
