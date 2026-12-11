// The one file that knows where the Clipboard module's code lives. The suites
// beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

type Listener = (event: unknown, ...given: unknown[]) => unknown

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
    stageRoot: '',
    text: '',
    clears: 0,
    flavours: [] as { format: string; buffer: Buffer }[],
    listeners: new Map<string, (event: unknown, ...given: unknown[]) => unknown>(),
    quitListeners: [] as (() => unknown)[],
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
  return { ...state, state, execFile }
})

// Electron, under its own method names.
vi.mock('electron', () => ({
  app: {
    ['getPath']: (): string => world.state.stageRoot,
    on: (name: string, listener: () => unknown): void => {
      if (name === 'will-quit') world.state.quitListeners.push(listener)
    }
  },
  clipboard: {
    ['writeText']: (text: string): void => {
      world.state.text = text
    },
    ['readText']: (): string => world.state.text,
    clear: (): void => {
      world.state.clears += 1
      world.state.flavours.length = 0
    },
    ['writeBuffer']: (format: string, buffer: Buffer): void => {
      world.state.flavours.push({ format, buffer })
    }
  },
  ipcMain: {
    handle: (name: string, listener: Listener): void => {
      world.state.listeners.set(name, listener)
    }
  }
}))

vi.mock('node:child_process', () => ({
  execFile: world.execFile,
  default: { execFile: world.execFile }
}))

const legacyFiles = await import('../../../src/main/clipboardFiles.js')
const legacyWrite = await import('../../../src/main/clipboardWrite.js')
const legacyStage = await import('../../../src/main/clipboardStage.js')
const legacyCopy = await import('../../../src/main/clipboardCopy.js')
const legacyText = await import('../../../src/main/clipboard.js')
const legacyNaming = await import('../../../src/renderer/src/utils/copyAsFile.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

const fieldsOf = (answer: unknown): Readonly<Record<string, unknown>> =>
  typeof answer === 'object' && answer !== null ? (answer as Record<string, unknown>) : {}

// ── names ────────────────────────────────────────────────────────────────────

export function safeName(raw: unknown): string {
  return ask(legacyStage.safeName, raw) as string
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

function refusalCode(message: string): 'nothing' | 'secret' | 'empty' {
  if (message.includes("can't be copied as a file")) return 'secret'
  return message.includes('empty') ? 'empty' : 'nothing'
}

export function snippetFile(snippet: SnippetSource | null): NamedFile {
  const legacySnippet = snippet && { ...snippet, secret: snippet.isSecret === true }
  const answer = fieldsOf(ask(legacyNaming.snippetFile, legacySnippet))
  if (typeof answer['error'] === 'string') {
    return { kind: 'refused', code: refusalCode(answer['error']) }
  }
  return { kind: 'file', name: String(answer['name']), content: String(answer['content']) }
}

// The file name a comparison's patch is copied under, from its left side's name.
export function patchFileName(leftName: unknown): string {
  const answer = ask(legacyNaming.diffPatchFile, {
    ready: true,
    isStreamed: false,
    comparableKind: 'text',
    left: { name: leftName },
    right: { name: 'right' },
    leftComparable: { text: 'a\n' },
    rightComparable: { text: 'b\n' }
  })
  return String(fieldsOf(answer)['name'])
}

// ── file flavours, read and written ──────────────────────────────────────────

export interface FlavourSource {
  readonly textOf: (format: string) => string
  readonly bytesOf: (format: string) => Buffer
}

export function pathsFromUriList(text: unknown): string[] {
  return ask(legacyFiles.pathsFromUriList, text) as string[]
}

export function pathsFromPlist(xml: unknown): string[] {
  return ask(legacyFiles.pathsFromPlist, xml) as string[]
}

export function pathsFromBinaryPlist(bytes: Buffer | null): string[] {
  return ask(legacyFiles.pathsFromBinaryPlist, bytes) as string[]
}

export function pathsFromHdrop(bytes: Buffer | null): string[] {
  return ask(legacyFiles.pathsFromHdrop, bytes) as string[]
}

export function clipboardFilePaths(source: FlavourSource): string[] {
  return ask(legacyFiles.clipboardFilePaths, {
    formats: () => [],
    ['readText']: source.textOf,
    ['readBuffer']: source.bytesOf
  }) as string[]
}

export function filenamesPlist(paths: readonly string[]): Buffer {
  return ask(legacyWrite.filenamesPlist, paths) as Buffer
}

export function hdrop(paths: readonly string[]): Buffer {
  return ask(legacyWrite.hdrop, paths) as Buffer
}

export function uriList(paths: readonly string[]): string {
  return ask(legacyWrite.uriList, paths) as string
}

export function gnomeCopiedFiles(paths: readonly string[]): string {
  return ask(legacyWrite.gnomeCopiedFiles, paths) as string
}

export function fileGroupDescriptor(name: string, size: number): Buffer {
  return ask(legacyWrite.fileGroupDescriptor, name, size) as Buffer
}

export function fileFlavours(spec: {
  readonly paths: unknown
  readonly platform: string
  readonly bytes?: Buffer
}): Flavour[] {
  return ask(legacyWrite.fileFlavours, spec) as Flavour[]
}

export function windowsFileDropListCommand(): { command: string; args: string[] } {
  return ask(legacyWrite.windowsFileDropListCommand) as { command: string; args: string[] }
}

export const WIN_CLIP_PATH_ENV: string = legacyWrite.WIN_CLIP_PATH_ENV
export const STAGE_TTL_MS: number = legacyStage.STAGE_TTL_MS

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
  world.state.stageRoot = stageRoot
  world.state.quitListeners.length = 0
  world.state.runs.length = 0
  world.state.flavours.length = 0
  world.state.clears = 0
  world.state.text = ''
  world.state.powershellFault = null
  becomePlatform(platform)
  legacyText.registerClipboardIpc()
  legacyCopy.registerClipboardCopyIpc()
}

export async function quitApp(): Promise<void> {
  await Promise.all(world.state.quitListeners.map((listener) => listener()))
  becomePlatform(realPlatform)
}

export async function sweepStage(): Promise<void> {
  await legacyStage.sweepStage()
}

function stagedOf(answer: unknown): Staged {
  const fields = fieldsOf(answer)
  return fields['ok'] === true
    ? { kind: 'staged', path: String(fields['path']) }
    : { kind: 'refused', code: String(fields['error']) }
}

export async function stageFile(name: unknown, bytes: unknown): Promise<Staged> {
  return stagedOf(await ask(legacyStage.stageFile, { name, bytes }))
}

function copiedOf(answer: unknown): Copied {
  const fields = fieldsOf(answer)
  if (fields['ok'] !== true) return { kind: 'refused', code: String(fields['error']) }
  return typeof fields['name'] === 'string'
    ? { kind: 'copied', name: fields['name'] }
    : { kind: 'copied' }
}

// Puts an already-staged path on the pasteboard as a file.
export async function copyPath(path: string): Promise<Copied> {
  return copiedOf(await ask(legacyCopy.copyPathToClipboard, path))
}

function invoke(name: string, ...given: readonly unknown[]): Promise<unknown> {
  const listener = world.state.listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return Promise.resolve(listener({}, ...given))
}

export async function copyText(text: unknown): Promise<'copied' | 'refused'> {
  return fieldsOf(await invoke('clipboard:write', text))['ok'] === true ? 'copied' : 'refused'
}

export async function readText(): Promise<string> {
  return String(await invoke('clipboard:read'))
}

export async function copyAsFile(name: unknown, content: unknown): Promise<Copied> {
  return copiedOf(await invoke('clipboard:writeFile', name, content))
}

export async function canCopyAsFile(): Promise<boolean> {
  return (await invoke('clipboard:canWriteFile')) === true
}

export const pasteboard = {
  text: (): string => world.state.text,
  putText: (text: string): void => {
    world.state.text = text
  },
  clears: (): number => world.state.clears,
  flavours: (): readonly Flavour[] => world.state.flavours
}

export const powershell = {
  runs: (): readonly PowershellRun[] => world.state.runs as PowershellRun[],
  // Every run from here on fails with this message, as a missing PowerShell does.
  failWith: (message: string): void => {
    world.state.powershellFault = message
  }
}
