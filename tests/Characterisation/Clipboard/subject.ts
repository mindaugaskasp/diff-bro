// The one file that knows where the Clipboard module's code lives. The suites
// beside it were frozen through the conversion; only these bindings moved.
import { vi } from 'vitest'
import { startModules } from '../../../src/App/MainProcess/startModules'
import { clipboardFilePaths as moduleFilePaths } from '../../../src/Modules/Clipboard/Application/clipboardFilePaths'
import { fileFlavours as moduleFileFlavours } from '../../../src/Modules/Clipboard/Application/fileFlavours'
import { fileGroupDescriptor as moduleDescriptor } from '../../../src/Modules/Clipboard/Application/fileGroupDescriptor'
import { filenamesPlist as modulePlist } from '../../../src/Modules/Clipboard/Application/filenamesPlist'
import { gnomeCopiedFiles as moduleGnomeFiles } from '../../../src/Modules/Clipboard/Application/gnomeCopiedFiles'
import { hdrop as moduleHdrop } from '../../../src/Modules/Clipboard/Application/hdrop'
import { pathsFromBinaryPlist as moduleBinaryPlist } from '../../../src/Modules/Clipboard/Application/pathsFromBinaryPlist'
import { pathsFromHdrop as moduleFromHdrop } from '../../../src/Modules/Clipboard/Application/pathsFromHdrop'
import { pathsFromPlist as moduleFromPlist } from '../../../src/Modules/Clipboard/Application/pathsFromPlist'
import { pathsFromUriList as moduleFromUriList } from '../../../src/Modules/Clipboard/Application/pathsFromUriList'
import { uriList as moduleUriList } from '../../../src/Modules/Clipboard/Application/uriList'
import { WIN_CLIP_PATH_ENV as MODULE_PATH_ENV } from '../../../src/Modules/Clipboard/Application/winClipPathEnv'
import { windowsFileDropListCommand as moduleDropCommand } from '../../../src/Modules/Clipboard/Application/windowsFileDropListCommand'
import { safeName as moduleSafeName } from '../../../src/Modules/Clipboard/Domain/safeName'
import { STAGE_TTL_MS as MODULE_STAGE_TTL_MS } from '../../../src/Modules/Clipboard/Domain/stageTtlMs'
import {
  patchFileName as modulePatchFileName,
  snippetFile as moduleSnippetFile
} from '../../../src/Modules/Clipboard/renderer'
import { idleLegacyMain } from '../../App/MainProcess/Legacy/idleLegacyMain'

type Listener = (event: unknown, request: unknown) => unknown
type LegacyMain = Parameters<typeof startModules>[0]
type Modules = ReturnType<typeof startModules>

export interface Flavour {
  readonly format: string
  readonly buffer: Buffer
}

interface PowershellRun {
  readonly command: string
  readonly args: readonly string[]
  readonly env: Readonly<Record<string, string | undefined>>
  readonly hasShell: boolean
  readonly timeout: number
}

interface ExecOptions {
  readonly env: Record<string, string | undefined>
  readonly shell?: unknown
  readonly timeout: number
}

type ExecDone = (fault: Error | null, output?: unknown) => void

const world = vi.hoisted(() => {
  const state = {
    runs: [] as unknown[],
    powershellFault: null as string | null
  }
  // Node's execFile, by the one form the module calls it in.
  const execFile = (...given: readonly unknown[]): void => {
    const [command, args, options, done] = given as [string, string[], ExecOptions, ExecDone]
    state.runs.push({
      command,
      args,
      env: options.env,
      hasShell: Boolean(options.shell),
      timeout: options.timeout
    })
    if (state.powershellFault === null) done(null, { stdout: '', stderr: '' })
    else done(new Error(state.powershellFault))
  }
  return { state, execFile }
})

vi.mock('node:child_process', () => ({
  execFile: world.execFile,
  default: { execFile: world.execFile }
}))

const app = {
  stageRoot: '',
  text: '',
  clears: 0,
  flavours: [] as Flavour[],
  listeners: new Map<string, Listener>(),
  quitListeners: [] as (() => unknown)[],
  modules: null as Modules | null
}

// The legacy main process, by what the Clipboard module is lent. The rest is
// other modules' and is never called here.
function legacyMain(): LegacyMain {
  return {
    ...idleLegacyMain(),
    ipcMain: {
      handle: (name, listener): void => {
        app.listeners.set(name, listener)
      }
    },
    clipboard: {
      text: () => Promise.resolve(app.text),
      putText: (text): Promise<void> => {
        app.text = text
        return Promise.resolve()
      },
      // One write replaces whatever was held.
      putFlavours: (flavours): Promise<void> => {
        app.clears += 1
        app.flavours.splice(0, app.flavours.length, ...flavours)
        return Promise.resolve()
      }
    },
    app: {
      ['getPath']: () => app.stageRoot,
      on: (_name, listener): void => {
        app.quitListeners.push(listener)
      }
    }
  }
}

const fieldsOf = (answer: unknown): Readonly<Record<string, unknown>> =>
  typeof answer === 'object' && answer !== null ? (answer as Record<string, unknown>) : {}

// The module's own functions take text and bytes; the suites also hand them
// what JavaScript callers once could.
function textOf(given: unknown): string {
  if (typeof given === 'string') return given
  return typeof given === 'number' ? String(given) : ''
}

const NOTHING = Buffer.alloc(0)

// ── names ────────────────────────────────────────────────────────────────────

export function safeName(raw: unknown): string {
  return moduleSafeName(textOf(raw))
}

export interface SnippetSource {
  readonly name?: string
  readonly content?: string
  readonly isSecret?: boolean
  readonly lang?: string
}

export type NamedFile =
  | { readonly kind: 'file'; readonly name: string; readonly content: string }
  | { readonly kind: 'refused'; readonly code: 'nothing' | 'secret' | 'empty' }

export function snippetFile(snippet: SnippetSource | null): NamedFile {
  const answer = moduleSnippetFile(snippet)
  return 'error' in answer
    ? { kind: 'refused', code: answer.error }
    : { kind: 'file', name: answer.name, content: answer.content }
}

// The file name a comparison's patch is copied under, from its left side's name.
export function patchFileName(leftName: unknown): string {
  return modulePatchFileName(typeof leftName === 'string' ? leftName : undefined)
}

// ── file flavours, read and written ──────────────────────────────────────────

export interface FlavourSource {
  readonly bytesOf: (format: string) => Promise<Buffer>
}

export function pathsFromUriList(text: unknown): string[] {
  return moduleFromUriList(textOf(text))
}

export function pathsFromPlist(xml: unknown): string[] {
  return moduleFromPlist(textOf(xml))
}

export function pathsFromBinaryPlist(bytes: Buffer | null): string[] {
  return moduleBinaryPlist(bytes ?? NOTHING)
}

export function pathsFromHdrop(bytes: Buffer | null): string[] {
  return moduleFromHdrop(bytes ?? NOTHING)
}

export function clipboardFilePaths(source: FlavourSource): Promise<string[]> {
  return moduleFilePaths(source)
}

export function filenamesPlist(paths: readonly string[]): Buffer {
  return modulePlist(paths)
}

export function hdrop(paths: readonly string[]): Buffer {
  return moduleHdrop(paths)
}

export function uriList(paths: readonly string[]): string {
  return moduleUriList(paths)
}

export function gnomeCopiedFiles(paths: readonly string[]): string {
  return moduleGnomeFiles(paths)
}

export function fileGroupDescriptor(name: string, size: number): Buffer {
  return moduleDescriptor(name, size)
}

export function fileFlavours(spec: {
  readonly paths: unknown
  readonly platform: string
  readonly bytes?: Buffer
}): Flavour[] {
  const given: readonly unknown[] = Array.isArray(spec.paths) ? spec.paths : []
  const paths = given.filter((path): path is string => typeof path === 'string')
  return moduleFileFlavours({ paths, platform: spec.platform, bytes: spec.bytes })
}

export function windowsFileDropListCommand(): { command: string; args: string[] } {
  return moduleDropCommand(undefined)
}

export const WIN_CLIP_PATH_ENV: string = MODULE_PATH_ENV
export const STAGE_TTL_MS: number = MODULE_STAGE_TTL_MS

// ── the app around them: a temp directory, a pasteboard, PowerShell ──────────

export type Staged =
  | { readonly kind: 'staged'; readonly path: string }
  | { readonly kind: 'refused'; readonly code: string }

export type Copied =
  | { readonly kind: 'copied'; readonly name?: string }
  | { readonly kind: 'refused'; readonly code: string }

const realPlatform = process.platform

function becomePlatform(platform: string): void {
  Object.defineProperty(process, 'platform', { value: platform, configurable: true })
}

// Starts the module as a launch does, on a platform, staging under a directory.
export function launchApp(stageRoot: string, platform: string = realPlatform): void {
  app.stageRoot = stageRoot
  app.quitListeners.length = 0
  app.flavours.length = 0
  app.clears = 0
  app.text = ''
  world.state.runs.length = 0
  world.state.powershellFault = null
  becomePlatform(platform)
  app.modules = startModules(legacyMain())
}

export async function quitApp(): Promise<void> {
  await Promise.all(app.quitListeners.map((listener) => listener()))
  becomePlatform(realPlatform)
}

// The sweep a quit runs, asked for on its own.
export async function sweepStage(): Promise<void> {
  await Promise.all(app.quitListeners.map((listener) => listener()))
}

function launchedModules(): Modules {
  if (!app.modules) throw new Error('the app was not launched')
  return app.modules
}

function bytesOf(given: unknown): Uint8Array {
  if (typeof given === 'string') return Buffer.from(given, 'utf8')
  // Node's Buffer is not this realm's Uint8Array under jsdom.
  return Buffer.isBuffer(given) || given instanceof Uint8Array ? given : NOTHING
}

export async function stageFile(name: unknown, bytes: unknown): Promise<Staged> {
  const staged = await launchedModules().clipboard.stageFile(textOf(name), bytesOf(bytes))
  return staged.ok
    ? { kind: 'staged', path: staged.value }
    : { kind: 'refused', code: staged.error }
}

// Puts an already-staged path on the pasteboard as a file.
export async function copyPath(path: string): Promise<Copied> {
  const copied = await launchedModules().clipboard.copyPath(path)
  return copied.ok ? { kind: 'copied' } : { kind: 'refused', code: copied.error }
}

// A request main refuses for its shape is thrown; the suites read that as a code.
async function invoke(name: string, request: unknown): Promise<Readonly<Record<string, unknown>>> {
  const listener = app.listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  try {
    return fieldsOf(await listener({}, request))
  } catch {
    return { ok: false, error: 'bad-request' }
  }
}

export async function copyText(text: unknown): Promise<'copied' | 'refused'> {
  return (await invoke('clipboard:write', { text }))['ok'] === true ? 'copied' : 'refused'
}

export async function readText(): Promise<string> {
  return String((await invoke('clipboard:read', {}))['value'])
}

export async function copyAsFile(name: unknown, content: unknown): Promise<Copied> {
  const answer = await invoke('clipboard:writeFile', { name, content })
  return answer['ok'] === true
    ? { kind: 'copied', name: String(fieldsOf(answer['value'])['name']) }
    : { kind: 'refused', code: String(answer['error']) }
}

export async function canCopyAsFile(): Promise<boolean> {
  return (await invoke('clipboard:canWriteFile', {}))['value'] === true
}

export const pasteboard = {
  text: (): string => app.text,
  putText: (text: string): void => {
    app.text = text
  },
  clears: (): number => app.clears,
  flavours: (): readonly Flavour[] => app.flavours
}

export const powershell = {
  runs: (): readonly PowershellRun[] => world.state.runs as PowershellRun[],
  // Every run from here on fails with this message, as a missing PowerShell does.
  failWith: (message: string): void => {
    world.state.powershellFault = message
  }
}
