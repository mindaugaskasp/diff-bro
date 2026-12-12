// The one file that knows where registering with git lives: the two launcher
// scripts, the `git config` vectors that add and remove the registration, and
// the sweep of what the launcher leaves behind. The suites beside it are
// frozen through the conversion; only these bindings move.
import { gitMergeScript, gitMergeTarget } from '../../../src/main/gitMergeTool.js'
import {
  GIT_TOOL_NAME as LEGACY_NAME,
  TEMP_PREFIX as LEGACY_PREFIX,
  TEMP_TTL_MS as LEGACY_TTL,
  gitToolScript,
  gitToolStatus,
  gitToolTarget,
  registerArgs,
  registerGitTool,
  runGit,
  sweepGitTemp,
  unregisterArgs,
  unregisterGitTool
} from '../../../src/main/gitTool.js'
import { MARK as LEGACY_MARK } from '../../../src/main/gitToolMark.js'

type Loose = (...given: readonly unknown[]) => unknown
type Fields = Readonly<Record<string, unknown>>

export const TOOL_NAME: string = LEGACY_NAME
// What the diff launcher's folders are named with, and how long they are kept.
export const LEFTOVER_PREFIX: string = LEGACY_PREFIX
export const LEFTOVER_TTL_MS: number = LEGACY_TTL
// The line that marks a launcher as this app's own.
export const MARK: string = LEGACY_MARK

// The machine a launcher is installed on.
export interface Machine {
  readonly home: string
  readonly platform?: string
  // Windows' local application folder, when the environment names one.
  readonly localFolder?: string
}

// What `git` answers one invocation with.
export interface GitAnswer {
  readonly ok: boolean
  readonly stdout: string
}
export type Git = (vector: string[]) => Promise<GitAnswer>

const legacyMachine = ({ localFolder, ...machine }: Machine): object => ({
  ...machine,
  ...(localFolder === undefined ? {} : { localAppData: localFolder })
})

export function diffLauncherPath(machine: Machine): string {
  return (gitToolTarget as Loose)(legacyMachine(machine)) as string
}

export function mergeLauncherPath(machine: Machine): string {
  return gitMergeTarget(diffLauncherPath(machine))
}

export function diffLauncher(executable: string, entry?: string): string {
  const script =
    entry === undefined ? gitToolScript(executable) : (gitToolScript as Loose)(executable, entry)
  return script as string
}

export function mergeLauncher(executable: string, entry?: string): string {
  const script =
    entry === undefined ? gitMergeScript(executable) : (gitMergeScript as Loose)(executable, entry)
  return script as string
}

export function registerVectors(diffScript: string, mergeScript?: string): string[][] {
  return mergeScript === undefined
    ? registerArgs(diffScript)
    : registerArgs(diffScript, mergeScript)
}

// What git names as its default tools now.
export interface Defaults {
  readonly diffTool?: string
  readonly mergeTool?: string
}

export function unregisterVectors(defaults?: Defaults): string[][] {
  return defaults === undefined
    ? unregisterArgs()
    : ((unregisterArgs as Loose)(defaults) as string[][])
}

export interface Status {
  readonly isAvailable: boolean
  readonly isRegistered: boolean
  readonly target: string
}

export async function status(machine: Machine, git: Git): Promise<Status> {
  const told = (await (gitToolStatus as Loose)({ ...legacyMachine(machine), git })) as Fields
  return {
    isAvailable: told['available'] === true,
    isRegistered: told['registered'] === true,
    target: String(told['target'])
  }
}

// Done, or why not.
export type Outcome =
  { readonly isDone: true } | { readonly isDone: false; readonly reason: string }

function outcomeOf(answer: unknown): Outcome {
  const { ok: isDone, error } = answer as { ok: boolean; error?: string }
  return isDone ? { isDone: true } : { isDone: false, reason: String(error) }
}

export interface Installing extends Machine {
  readonly executable: string
  readonly entry?: string
}

export async function register(installing: Installing, git: Git): Promise<Outcome> {
  const { executable, entry, ...machine } = installing
  const asked = { ...legacyMachine(machine), exePath: executable, entryPath: entry, git }
  return outcomeOf(await (registerGitTool as Loose)(asked))
}

export async function unregister(machine: Machine, git: Git): Promise<Outcome> {
  return outcomeOf(await (unregisterGitTool as Loose)({ ...legacyMachine(machine), git }))
}

// How many folders the launcher left behind were removed.
export function sweep(folder: string, now?: number): number {
  return now === undefined ? sweepGitTemp(folder) : sweepGitTemp(folder, now)
}

// The real git, as the registration runs it.
export function realGit(vector: string[]): Promise<GitAnswer> {
  return runGit(vector)
}
