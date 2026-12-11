// The one file that knows where the Runner module's rules live. The suites
// beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

vi.mock('electron', () => ({ app: { ['getLocale']: (): string => 'en' } }))

const legacyConfig = await import('../../../src/main/runnerConfig.js')
const legacyCore = await import('../../../src/main/runnerCore.js')
const legacyCurl = await import('../../../src/main/curlCommand.js')
const legacyDetect = await import('../../../src/main/runnerDetect.js')
const legacyProgram = await import('../../../src/main/runnerProgram.js')
const legacyRuns = await import('../../../src/main/runnerRuns.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

type Fields = Readonly<Record<string, unknown>>

// ── what a snippet becomes ───────────────────────────────────────────────────

export type Curl = { readonly args: string[] } | { readonly error: string; readonly char?: string }

export function curlArgs(code: string): Curl {
  return ask(legacyCurl.parseCurlCommand, code) as Curl
}

export type Invocation =
  | { readonly args: string[]; readonly stdin: string }
  | { readonly error: string; readonly char?: string }

export function invocationFor(language: string, code: string): Invocation {
  return ask(legacyCore.invocationFor, language, code) as Invocation
}

export function isRunnable(language: unknown): boolean {
  return ask(legacyCore.isRunnableLanguage, language) as boolean
}

export function versionIn(language: string, output: string): string | null {
  return ask(legacyCore.parseVersion, language, output) as string | null
}

export function withoutAnsi(text: string): string {
  return ask(legacyCore.stripAnsi, text) as string
}

export function childEnvironment(environment: Record<string, string>): Record<string, string> {
  return ask(legacyCore.childEnv, environment) as Record<string, string>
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

function legacyFs(files: Files): Fields {
  return {
    ['readdir']: files.names,
    isProgramFile: files.isProgram,
    ['realpath']: files.realPath
  }
}

export function searchDirs(machine: Machine): string[] {
  return ask(legacyDetect.searchDirs, machine) as string[]
}

export function candidatePaths(machine: Machine, names: Files['names']): string[] {
  return ask(legacyDetect.candidatePaths, { ...machine, ['readdir']: names }) as string[]
}

export function isTrap(path: string, platform: string, files: Files): boolean {
  return ask(legacyDetect.isTrap, path, { platform, fs: legacyFs(files) }) as boolean
}

export function newestFirst(programs: readonly Program[]): Program[] {
  return ask(legacyDetect.newestFirst, programs) as Program[]
}

export function detectPrograms(
  machine: Machine,
  files: Files,
  askVersion: (exe: string) => Promise<string | null>
): Promise<Program[]> {
  return ask(legacyDetect.detectPrograms, {
    ...machine,
    fs: legacyFs(files),
    ['readVersion']: ({ exe }: { exe: string }) => askVersion(exe)
  }) as Promise<Program[]>
}

const legacyDisk = legacyProgram.programFs as Record<string, (path: string) => unknown>

export const diskFiles: Files = {
  names: (directory) => legacyDisk['readdir']?.(directory) as string[],
  isProgram: (path) => legacyDisk['isProgramFile']?.(path) as boolean,
  realPath: (path) => legacyDisk['realpath']?.(path) as string
}

export function typedPathRefusal(
  path: unknown,
  rules: {
    readonly platform: string
    readonly isProgram: (path: string) => boolean
    readonly isTrap?: (path: string) => boolean
  }
): string | null {
  return ask(legacyProgram.typedPathRefusal, path, {
    platform: rules.platform,
    fs: { isProgramFile: rules.isProgram },
    isTrap: rules.isTrap ?? ((): boolean => false)
  }) as string | null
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
  return ask(legacyProgram.programForEnable, {
    known: asked.known,
    fs: { isProgramFile: asked.isProgram },
    detect: asked.detect,
    pick: asked.pick
  }) as Promise<Choice>
}

// ── what the user turned on ──────────────────────────────────────────────────

export interface LanguageSettings {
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

function settingsOf(config: unknown): Settings {
  const { languages, confirmed } = config as {
    languages: Record<string, Fields>
    confirmed: unknown
  }
  return {
    languages: Object.fromEntries(
      Object.entries(languages).map(([language, kept]) => [
        language,
        {
          isEnabled: kept['enabled'] === true,
          path: kept['path'] as string | null,
          version: kept['version'] as string | null,
          stopAfterMinutes: kept['stopAfterMinutes'] as number
        }
      ])
    ),
    isConfirmed: confirmed === true
  }
}

// What a runners file holding this adds up to.
export function settingsFrom(raw: unknown): Settings {
  return settingsOf(ask(legacyConfig.sanitizeConfig, raw))
}

export function settingsAt(file: string): Settings {
  return settingsOf(ask(legacyConfig.readConfig, file))
}

// Turns one language on at a path, and keeps the file.
export function keepEnabled(file: string, language: string, program: Program): void {
  const config = ask(legacyConfig.readConfig, file)
  ask(
    legacyConfig.writeConfig,
    file,
    ask(legacyConfig.withLanguage, config, language, { enabled: true, ...program })
  )
}

export function isStopAfterMinutes(minutes: unknown): boolean {
  return ask(legacyConfig.isStopAfterMinutes, minutes) as boolean
}

// ── what may run ─────────────────────────────────────────────────────────────

export function refusalFor(request: {
  readonly language: unknown
  readonly code: unknown
  readonly snippetId?: unknown
  // The raw runners file.
  readonly runners: unknown
  readonly store: unknown
}): string | null {
  return ask(legacyRuns.refusalFor, {
    language: request.language,
    code: request.code,
    snippetId: request.snippetId,
    config: ask(legacyConfig.sanitizeConfig, request.runners),
    store: request.store
  }) as string | null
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

export function startRun(options: RunOptions): RunControl {
  return ask(legacyCore.startRun, options) as RunControl
}

export function versionOf(asked: {
  readonly exe: string
  readonly language: string
  readonly execFile?: (...given: never[]) => unknown
}): Promise<string | null> {
  return ask(legacyCore.readVersion, asked) as Promise<string | null>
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
  const runs = ask(legacyRuns.createRuns, { start }) as Runs
  return {
    ...runs,
    begin: (run) => runs.begin({ exe: 'x', language: 'php', code: '', ...run } as never)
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
  return ask(legacyRuns.createOutputBatch, options) as Batch
}
