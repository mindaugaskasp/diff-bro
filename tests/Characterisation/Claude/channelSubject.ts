// The one file that knows how the Claude connection's channels are served. The
// suite beside it was frozen through the conversion; only these bindings moved.
//
// Nothing here can reach the user's own Claude apps: the home folder is a
// temporary one, checked before every call, and no program is ever started,
// only recorded. A first draft mocked the os module with vi.mock, which never
// reached the code under test, and wrote the real Claude Desktop config.
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import os, { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>

const root = mkdtempSync(join(tmpdir(), 'diffbro-claude-channels-'))
export const profileDirectory = join(root, 'profile')
export const home = join(root, 'home')
mkdirSync(profileDirectory)
mkdirSync(home)

const listeners = new Map<string, Listener>()

// The outside world, as the suite sets it.
export const world = {
  // The vault key, or null while it cannot be read.
  key: null as Buffer | null,
  // Each native question shown, and what the user answers: true goes on.
  questions: [] as Fields[],
  answers: [] as boolean[],
  // Each program main started, and whether the next one fails.
  started: [] as { file: string; args: string[]; options: Fields }[],
  shouldFail: false,
  // What every open window was sent.
  sent: [] as string[]
}

vi.mock('electron', () => ({
  app: {
    ['getPath']: (): string => profileDirectory,
    ['getLocale']: (): string => 'en',
    ['getAppPath']: (): string => '/repo',
    isPackaged: true
  },
  ['BrowserWindow']: {
    fromWebContents: (): null => null,
    ['getAllWindows']: (): unknown[] => [
      {
        webContents: {
          send: (name: string): void => {
            world.sent.push(name)
          }
        }
      }
    ]
  },
  // Main now asks over no window with the question alone; it is the last given.
  dialog: {
    showMessageBox: (...given: Fields[]): Promise<{ response: number }> => {
      world.questions.push(given.at(-1) ?? {})
      return Promise.resolve({ response: world.answers.shift() === true ? 0 : 1 })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: {
    key: (): Promise<Buffer> =>
      world.key ? Promise.resolve(world.key) : Promise.reject(new Error('locked'))
  }
}))

type Answered = (error: Error | null, stdout: string, stderr: string) => void

const recordingExecFile = (
  ...[file, args, options, answered]: [string, string[], Fields, Answered]
): void => {
  world.started.push({ file, args, options })
  answered(world.shouldFail ? new Error('exit 1') : null, '', '')
}

// No program is ever started from here: each launch is only recorded.
vi.mock('node:child_process', () => ({
  execFile: recordingExecFile,
  default: { execFile: recordingExecFile }
}))
vi.mock('child_process', () => ({
  execFile: recordingExecFile,
  default: { execFile: recordingExecFile }
}))
// The home folder is the temporary one for as long as this file runs: faked on
// the os module itself, which reaches a source file's own import in every
// runner, and in the environment as well. Checked again before every call.
const realEnvironment = {
  HOME: process.env['HOME'],
  USERPROFILE: process.env['USERPROFILE'],
  APPDATA: process.env['APPDATA']
}

function fakeHome(): void {
  vi.spyOn(os, 'homedir').mockReturnValue(home)
  // Pushes the patched function through to every `import { homedir }`.
  syncBuiltinESMExports()
  process.env['HOME'] = home
  process.env['USERPROFILE'] = home
  process.env['APPDATA'] = join(home, 'AppData', 'Roaming')
}

fakeHome()

// Loaded only now, as the code under test is: a by-name import is bound to
// what the os module held when its importer was first evaluated.
const { seenHomes } = await import('./homeProbe')

function assertTemporaryHome(): void {
  if (seenHomes().some((seen) => seen !== home)) {
    throw new Error('refusing to go on: the home folder is the real one')
  }
}

assertTemporaryHome()

// The module as the app starts it: the legacy main process lends Electron,
// the vault key and the inbox through App/Main's claudeLent. The home folder and
// the program runner are named here outright as well, so neither depends on
// a fake having reached the lender.
const { claudeLent } = await import('../../../src/App/MainProcess/Claude/claudeLent')
const { startModules } = await import('../../../src/App/MainProcess/startModules')
const { createTranslator } = await import('../../../src/Shared/I18n/createTranslator')
const { idleLegacyMain } = await import('../../App/MainProcess/Legacy/idleLegacyMain')

const recordedRun = (file: string, args: string[], options: object): Promise<unknown> => {
  world.started.push({ file, args, options: { ...options } })
  return world.shouldFail ? Promise.reject(new Error('exit 1')) : Promise.resolve()
}

startModules({
  ...idleLegacyMain(),
  ipcMain: {
    handle: (name, listener): void => {
      listeners.set(name, listener)
    }
  },
  claude: {
    ...claudeLent,
    homedir: () => home,
    environment: () => ({ ...process.env, HOME: home, APPDATA: join(home, 'AppData', 'Roaming') }),
    runProgram: recordedRun
  },
  translate: createTranslator('en')
})

export const inboxDirectory = join(profileDirectory, 'claude-inbox')

// The inbox folder itself is kept: main watches it from the moment it starts.
export function resetWorld(): void {
  fakeHome()
  assertTemporaryHome()
  for (const name of readdirSync(profileDirectory)) {
    if (name !== 'claude-inbox')
      rmSync(join(profileDirectory, name), { force: true, recursive: true })
  }
  for (const name of readdirSync(inboxDirectory))
    rmSync(join(inboxDirectory, name), { force: true })
  rmSync(home, { force: true, recursive: true })
  mkdirSync(home)
  Object.assign(world, {
    key: null,
    questions: [],
    answers: [],
    started: [],
    shouldFail: false,
    sent: []
  })
}

export function removeWorld(): void {
  rmSync(root, { force: true, recursive: true })
  vi.mocked(os.homedir).mockRestore()
  syncBuiltinESMExports()
  for (const [name, kept] of Object.entries(realEnvironment)) {
    if (kept === undefined) Reflect.deleteProperty(process.env, name)
    else process.env[name] = kept
  }
}

// Puts a Claude Code CLI where the installer would, in the temporary home.
export function installCli(): string {
  assertTemporaryHome()
  const name = process.platform === 'win32' ? 'claude.exe' : 'claude'
  const path = join(home, '.local', 'bin', name)
  mkdirSync(join(home, '.local', 'bin'), { recursive: true })
  writeFileSync(path, '')
  return path
}

// A request main refuses for its shape never reaches a handler.
async function invoke(name: string, request: unknown): Promise<Fields> {
  assertTemporaryHome()
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  try {
    return (await listener({ sender: {} }, request)) as Fields
  } catch {
    return { ok: false, error: 'bad-request' }
  }
}

// ── the connection ───────────────────────────────────────────────────────────

export interface Connection {
  readonly isEnabled: boolean
  readonly scopes: Readonly<Record<string, boolean>>
  // The vault key could not be read, so nothing can be signed or verified.
  readonly hasKeyError: boolean
  readonly setup: { readonly cli: string; readonly desktopJson: string }
}

export type Changed = Connection | { readonly refusal: string }

function connectionOf(answer: Fields): Changed {
  if (answer['ok'] !== true) return { refusal: String(answer['error']) }
  return answer['value'] as Connection
}

export async function connection(): Promise<Connection> {
  return connectionOf(await invoke('claude:connection', {})) as Connection
}

// Signs the grant under the vault key and keeps it. The grant is whatever the
// window sent.
export async function setConnection(grant: unknown): Promise<Changed> {
  return connectionOf(await invoke('claude:setConnection', grant))
}

export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

export async function activity(): Promise<Logged[]> {
  return (await invoke('claude:activity', {}))['value'] as Logged[]
}

export async function clearActivity(): Promise<void> {
  await invoke('claude:clearActivity', {})
}

// ── the inbox ────────────────────────────────────────────────────────────────

export async function inboxList(): Promise<Fields[]> {
  return (await invoke('inbox:list', {}))['value'] as Fields[]
}

// An id that is not text names no proposal.
export async function inboxRead(id: unknown): Promise<Fields | null> {
  return ((await invoke('inbox:read', { id }))['value'] ?? null) as Fields | null
}

// Whether the id named a proposal's place at all; only then is anything removed.
export async function isDiscarded(id: unknown): Promise<boolean> {
  return (await invoke('inbox:discard', { id }))['value'] === true
}

// ── the Claude apps ──────────────────────────────────────────────────────────

interface AppState {
  readonly isAvailable: boolean
  readonly status: string
}

export interface Apps {
  readonly code: AppState
  // Null where Claude Desktop does not ship.
  readonly desktop: AppState | null
}

export async function apps(): Promise<Apps> {
  return (await invoke('claude:apps', {}))['value'] as Apps
}

export type Connected =
  | { readonly kind: 'connected'; readonly apps: Apps }
  | { readonly kind: 'canceled'; readonly apps: Apps }
  | { readonly kind: 'refused'; readonly reason: string; readonly apps?: Apps }

// The window names a target, never a path or a command.
export async function connectApp(target: unknown): Promise<Connected> {
  const answer = await invoke('claude:connectApp', { target })
  if (answer['ok'] === true) return answer['value'] as Connected
  if (typeof answer['error'] === 'string') return { kind: 'refused', reason: answer['error'] }
  const { code, apps: found } = answer['error'] as { code: string; apps: Apps }
  return { kind: 'refused', reason: code, apps: found }
}
