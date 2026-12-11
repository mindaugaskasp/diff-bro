// The one file that knows how the Claude connection's channels are served. The
// suite beside it is frozen through the conversion; only these bindings move.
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
type Listener = (event: unknown, ...given: unknown[]) => unknown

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
  ipcMain: {
    handle: (name: string, listener: Listener): void => {
      listeners.set(name, listener)
    }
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
  dialog: {
    showMessageBox: (_parent: unknown, options: Fields): Promise<{ response: number }> => {
      world.questions.push(options)
      return Promise.resolve({ response: world.answers.shift() === true ? 0 : 1 })
    }
  }
}))

vi.mock('../../../src/main/vault.js', () => ({
  ['getVaultKey']: (): Promise<Buffer> =>
    world.key ? Promise.resolve(world.key) : Promise.reject(new Error('locked'))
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

const { registerClaudeIpc } = await import('../../../src/main/claude.js')
registerClaudeIpc()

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

function invoke(name: string, ...given: unknown[]): Promise<unknown> {
  assertTemporaryHome()
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return Promise.resolve(listener({ sender: {} }, ...given))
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

function connectionOf(answer: unknown): Changed {
  const { enabled, keyError, error, ...others } = answer as Fields
  if (typeof error === 'string') return { refusal: error }
  return { ...others, isEnabled: enabled === true, hasKeyError: keyError === true } as Connection
}

export async function connection(): Promise<Connection> {
  return connectionOf(await invoke('claude:connection')) as Connection
}

// Signs the grant under the vault key and keeps it. The grant is whatever the
// window sent.
export async function setConnection(grant: unknown): Promise<Changed> {
  const legacy =
    typeof grant === 'object' && grant !== null && 'isEnabled' in grant
      ? { ...grant, enabled: grant.isEnabled }
      : grant
  return connectionOf(await invoke('claude:setConnection', legacy))
}

export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

export async function activity(): Promise<Logged[]> {
  const entries = (await invoke('claude:activity')) as Fields[]
  return entries.map((entry) => ({
    when: Number(entry['at']),
    tool: String(entry['tool']),
    touched: typeof entry['item'] === 'string' ? entry['item'] : null
  }))
}

export async function clearActivity(): Promise<void> {
  await invoke('claude:clearActivity')
}

// ── the inbox ────────────────────────────────────────────────────────────────

export async function inboxList(): Promise<Fields[]> {
  return (await invoke('inbox:list')) as Fields[]
}

export async function inboxRead(id: unknown): Promise<Fields | null> {
  return (await invoke('inbox:read', id)) as Fields | null
}

// Whether the id named a proposal's place at all; only then is anything removed.
export async function isDiscarded(id: unknown): Promise<boolean> {
  return ((await invoke('inbox:discard', id)) as { ok: boolean }).ok
}

// ── the Claude apps ──────────────────────────────────────────────────────────

export interface AppState {
  readonly isAvailable: boolean
  readonly status: string
}

export interface Apps {
  readonly code: AppState
  // Null where Claude Desktop does not ship.
  readonly desktop: AppState | null
}

function appOf(state: unknown): AppState | null {
  if (typeof state !== 'object' || state === null) return null
  const fields = state as Fields
  return { isAvailable: fields['available'] === true, status: String(fields['status']) }
}

function appsOf(answer: unknown): Apps {
  const { code, desktop } = answer as Fields
  return { code: appOf(code) ?? { isAvailable: false, status: 'unknown' }, desktop: appOf(desktop) }
}

export async function apps(): Promise<Apps> {
  return appsOf(await invoke('claude:apps'))
}

export type Connected =
  | { readonly kind: 'connected'; readonly apps: Apps }
  | { readonly kind: 'canceled'; readonly apps: Apps }
  | { readonly kind: 'refused'; readonly reason: string; readonly apps?: Apps }

// The window names a target, never a path or a command.
export async function connectApp(target: unknown): Promise<Connected> {
  const answer = (await invoke('claude:connectApp', target)) as Fields
  const found = answer['apps'] === undefined ? {} : { apps: appsOf(answer['apps']) }
  if (answer['ok'] === true) return { kind: 'connected', apps: appsOf(answer['apps']) }
  if (answer['canceled'] === true) return { kind: 'canceled', apps: appsOf(answer['apps']) }
  return { kind: 'refused', reason: String(answer['error']), ...found }
}
