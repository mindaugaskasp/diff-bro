// The one file that knows where the Runner module's rules live. The suites
// beside it were frozen through the conversion; only these bindings moved.
import type { Spawning } from '../../../src/Modules/Runner/Application/Ports/ProgramRunner'
import { outputBatch as moduleOutputBatch } from '../../../src/Modules/Runner/Application/outputBatch'
import { programForEnable as moduleProgramForEnable } from '../../../src/Modules/Runner/Application/programForEnable'
import { RunRegistryService } from '../../../src/Modules/Runner/Application/RunRegistryService'
import { startRunChannel } from '../../../src/Modules/Runner/Contract/StartRunChannel'
import { useProgramPathChannel } from '../../../src/Modules/Runner/Contract/UseProgramPathChannel'
import { childEnvironment as moduleChildEnvironment } from '../../../src/Modules/Runner/Domain/Invocation/childEnvironment'
import { curlArgs as moduleCurlArgs } from '../../../src/Modules/Runner/Domain/Curl/curlArgs'
import { invocationFor as moduleInvocationFor } from '../../../src/Modules/Runner/Domain/Invocation/invocationFor'
import { isRunnableLanguage } from '../../../src/Modules/Runner/Domain/Language/isRunnableLanguage'
import { isStopAfterMinutes as moduleIsStopAfter } from '../../../src/Modules/Runner/Domain/Setting/isStopAfterMinutes'
import { isTrap as moduleIsTrap } from '../../../src/Modules/Runner/Domain/Program/isTrap'
import type { Language } from '../../../src/Modules/Runner/Domain/Language/Language'
import { newestFirst as moduleNewestFirst } from '../../../src/Modules/Runner/Domain/Program/newestFirst'
import type { RunnerSettings } from '../../../src/Modules/Runner/Domain/Setting/RunnerSettings'
import { runRefusal } from '../../../src/Modules/Runner/Domain/Invocation/runRefusal'
import { settingsFrom as moduleSettingsFrom } from '../../../src/Modules/Runner/Domain/Setting/settingsFrom'
import { versionIn as moduleVersionIn } from '../../../src/Modules/Runner/Domain/Program/versionIn'
import { withLanguage } from '../../../src/Modules/Runner/Domain/Setting/withLanguage'
import { withoutAnsi as moduleWithoutAnsi } from '../../../src/Modules/Runner/Domain/Report/withoutAnsi'
import { candidatePaths as moduleCandidatePaths } from '../../../src/Modules/Runner/Infrastructure/candidatePaths'
import type { ChildProcesses } from '../../../src/Modules/Runner/Infrastructure/ChildProcesses'
import { DISK_FILES } from '../../../src/Modules/Runner/Infrastructure/diskFiles'
import type { Machine as ModuleMachine } from '../../../src/Modules/Runner/Infrastructure/Machine'
import { NODE_CHILD_PROCESSES } from '../../../src/Modules/Runner/Infrastructure/nodeChildProcesses'
import { ProgramFinderGateway } from '../../../src/Modules/Runner/Infrastructure/ProgramFinderGateway'
import { ProgramRunnerGateway } from '../../../src/Modules/Runner/Infrastructure/ProgramRunnerGateway'
import { RunnerSettingsGateway } from '../../../src/Modules/Runner/Infrastructure/RunnerSettingsGateway'
import { searchFolders } from '../../../src/Modules/Runner/Infrastructure/searchFolders'
import { typedPathRefusal as moduleTypedPathRefusal } from '../../../src/Modules/Runner/Infrastructure/typedPathRefusal'

// ── what a snippet becomes ───────────────────────────────────────────────────

export type Curl = { readonly args: string[] } | { readonly error: string; readonly char?: string }

export function curlArgs(code: string): Curl {
  const args = moduleCurlArgs(code)
  return Array.isArray(args) ? { args } : args
}

export type Invocation =
  | { readonly args: string[]; readonly stdin: string }
  | { readonly error: string; readonly char?: string }

export function invocationFor(language: string, code: string): Invocation {
  return moduleInvocationFor(language as Language, code)
}

export function isRunnable(language: unknown): boolean {
  return isRunnableLanguage(language)
}

export function versionIn(language: string, output: string): string | null {
  return moduleVersionIn(language, output)
}

export function withoutAnsi(text: string): string {
  return moduleWithoutAnsi(text)
}

export function childEnvironment(environment: Record<string, string>): Record<string, string> {
  return moduleChildEnvironment(environment) as Record<string, string>
}

// ── which programs there are ─────────────────────────────────────────────────

export interface Machine {
  readonly language: string
  readonly platform: string
  readonly env: Readonly<Record<string, string | undefined>>
  readonly home: string
}

// A disk, by what finding a program asks of it.
export interface Files {
  readonly names: (directory: string) => string[]
  readonly isProgram: (path: string) => boolean
  readonly realPath: (path: string) => string
}

export interface Program {
  readonly path: string
  readonly version: string
}

export function searchDirs(machine: Machine): string[] {
  return searchFolders(machine as ModuleMachine)
}

export function candidatePaths(machine: Machine, names: Files['names']): string[] {
  return moduleCandidatePaths(machine as ModuleMachine, names)
}

export function isTrap(path: string, platform: string, files: Files): boolean {
  return moduleIsTrap(path, { platform, isProgram: files.isProgram })
}

export function newestFirst(programs: readonly Program[]): Program[] {
  return moduleNewestFirst(programs)
}

export function detectPrograms(
  machine: Machine,
  files: Files,
  askVersion: (exe: string) => Promise<string | null>
): Promise<Program[]> {
  const finder = new ProgramFinderGateway({
    machine: (): Machine => machine,
    files,
    versionOf: askVersion
  })
  return finder.find(machine.language as Language)
}

export const diskFiles: Files = DISK_FILES

// A typed path reaches the rules only once the channel has taken it as text.
export function typedPathRefusal(
  path: unknown,
  rules: {
    readonly platform: string
    readonly isProgram: (path: string) => boolean
    readonly isTrap?: (path: string) => boolean
  }
): string | null {
  const asked = useProgramPathChannel.request.safeParse({ language: 'python', path })
  if (!asked.success) return 'bad-request'
  return moduleTypedPathRefusal(asked.data.path, {
    platform: rules.platform,
    isProgram: rules.isProgram,
    isTrap: rules.isTrap ?? ((): boolean => false)
  })
}

export interface Choice {
  readonly path: string | null
  readonly notice?: string
}

export function programForEnable(asked: {
  readonly known: string | null
  readonly isProgram: (path: string) => boolean
  readonly detect: () => Promise<Program[]>
  readonly pick: () => Promise<string | null>
}): Promise<Choice> {
  return moduleProgramForEnable(asked)
}

// ── what the user turned on ──────────────────────────────────────────────────

interface LanguageSettings {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes: number
}

export interface Settings {
  readonly languages: Readonly<Record<string, LanguageSettings>>
  // Whether the first-run warning was answered.
  readonly isConfirmed: boolean
}

// What a runners file holding this adds up to.
export function settingsFrom(raw: unknown): Settings {
  return moduleSettingsFrom(raw)
}

export function settingsAt(file: string): Settings {
  return new RunnerSettingsGateway(() => file).settings()
}

// Turns one language on at a path, and keeps the file.
export function keepEnabled(file: string, language: string, program: Program): void {
  const store = new RunnerSettingsGateway(() => file)
  store.keep(withLanguage(store.settings(), language as Language, { isEnabled: true, ...program }))
}

export function isStopAfterMinutes(minutes: unknown): boolean {
  return moduleIsStopAfter(minutes)
}

// ── what may run ─────────────────────────────────────────────────────────────

function isSecretIn(store: unknown, snippetId: unknown): boolean {
  const entries = (store as { entries?: unknown } | null)?.entries
  if (!Array.isArray(entries) || !snippetId) return false
  return entries.some(
    (entry: { id?: unknown; secret?: unknown }) => entry.id === snippetId && entry.secret === true
  )
}

// A request reaches the rules only once the channel has taken its shape.
export function refusalFor(request: {
  readonly language: unknown
  readonly code: unknown
  readonly snippetId?: unknown
  // The raw runners file.
  readonly runners: unknown
  readonly store: unknown
}): string | null {
  const asked = startRunChannel.request.safeParse({
    language: request.language,
    code: request.code
  })
  if (!asked.success) return 'bad-request'
  const settings: RunnerSettings = moduleSettingsFrom(request.runners)
  return runRefusal({
    language: asked.data.language,
    code: asked.data.code,
    settings,
    isSecret: isSecretIn(request.store, request.snippetId)
  })
}

export interface Chunk {
  readonly stream: string
  readonly text: string
}

export interface Exit {
  readonly reason: string
  readonly code?: number | null
  readonly signal?: string | null
  readonly ms?: number
}

export interface RunOptions {
  readonly exe: string
  readonly language: string
  readonly code: string
  readonly onOutput: (chunk: Chunk) => void
  readonly onExit: (exit: Exit) => void
  // The argv, where a test's stand-in interpreter needs its own.
  readonly args?: string[] | undefined
  readonly limits?: { readonly timeoutMs?: number; readonly maxOutputBytes?: number }
  readonly spawn?: (...given: never[]) => unknown
  readonly platform?: string
}

export interface RunControl {
  readonly stop: () => void
}

function runnerOver(options: Pick<RunOptions, 'spawn' | 'platform'>): ProgramRunnerGateway {
  return new ProgramRunnerGateway({
    spawn: (options.spawn ?? NODE_CHILD_PROCESSES.spawn) as ChildProcesses['spawn'],
    execFile: NODE_CHILD_PROCESSES.execFile,
    platform: options.platform ?? process.platform
  })
}

export function startRun(options: RunOptions): RunControl {
  const invocation = moduleInvocationFor(options.language as Language, options.code)
  if ('error' in invocation) throw new Error(invocation.error)
  const { timeoutMs, maxOutputBytes } = options.limits ?? {}
  return runnerOver(options).start({
    exe: options.exe,
    args: options.args ?? invocation.args,
    stdin: invocation.stdin,
    timeoutMs,
    maxOutputBytes,
    onOutput: options.onOutput,
    onExit: options.onExit
  })
}

export async function versionOf(asked: {
  readonly exe: string
  readonly language: string
  readonly execFile?: (...given: never[]) => unknown
}): Promise<string | null> {
  const runner = new ProgramRunnerGateway({
    spawn: NODE_CHILD_PROCESSES.spawn,
    execFile: (asked.execFile ?? NODE_CHILD_PROCESSES.execFile) as ChildProcesses['execFile'],
    platform: process.platform
  })
  return moduleVersionIn(asked.language, (await runner.versionOutput(asked.exe)) ?? '')
}

export interface Runs {
  readonly begin: (run: {
    readonly owner?: number
    readonly key: string
    readonly onOutput: (chunk: Chunk) => void
    readonly onExit: (exit: Exit) => void
  }) => string
  readonly stop: (runId: string) => void
  readonly stopIfOwner: (runId: string, owner: number) => void
  readonly stopAll: () => void
  readonly stopOwnedBy: (owner: number) => void
}

// The runs going, over a starter the suite supplies.
export function runsOver(start: (options: RunOptions) => RunControl): Runs {
  const registry = new RunRegistryService((spawning: Spawning) =>
    start({
      exe: spawning.exe,
      language: 'php',
      code: '',
      onOutput: spawning.onOutput as (chunk: Chunk) => void,
      onExit: spawning.onExit as (exit: Exit) => void
    })
  )
  return {
    begin: (run) =>
      registry.begin({
        owner: run.owner,
        key: run.key,
        exe: 'x',
        args: [],
        stdin: '',
        onOutput: run.onOutput,
        onExit: run.onExit
      }),
    stop: (runId): void => {
      registry.stop(runId)
    },
    stopIfOwner: (runId, owner): void => {
      registry.stopIfOwner(runId, owner)
    },
    stopAll: (): void => {
      registry.stopAll()
    },
    stopOwnedBy: (owner): void => {
      registry.stopOwnedBy(owner)
    }
  }
}

export interface Batch {
  readonly add: (chunk: Chunk) => void
  readonly flush: () => void
}

export function outputBatch(options: {
  readonly send: (chunk: Chunk) => void
  readonly intervalMs?: number
  readonly maxChars?: number
}): Batch {
  return moduleOutputBatch(options) as Batch
}
