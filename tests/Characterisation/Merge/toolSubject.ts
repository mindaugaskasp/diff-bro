// The one file that knows where registering with git lives: the two launcher
// scripts, the `git config` vectors that add and remove the registration, and
// the sweep of what the launcher leaves behind. The suites beside it are
// frozen through the conversion; only these bindings move.
import { GitToolService } from '../../../src/Modules/Merge/Application/GitToolService'
import { diffLauncherScript } from '../../../src/Modules/Merge/Domain/GitTool/diffLauncherScript'
import { LAUNCHER_MARK } from '../../../src/Modules/Merge/Domain/GitTool/launcherMark'
import { LEFTOVER_PREFIX as MODULE_PREFIX } from '../../../src/Modules/Merge/Domain/GitTool/leftoverPrefix'
import { LEFTOVER_TTL_MS as MODULE_TTL } from '../../../src/Modules/Merge/Domain/GitTool/leftoverTtlMs'
import { mergeLauncherScript } from '../../../src/Modules/Merge/Domain/GitTool/mergeLauncherScript'
import { registerVectors as moduleRegisterVectors } from '../../../src/Modules/Merge/Domain/GitTool/registerVectors'
import { TOOL_NAME as MODULE_NAME } from '../../../src/Modules/Merge/Domain/GitTool/toolName'
import { unregisterVectors as moduleUnregisterVectors } from '../../../src/Modules/Merge/Domain/GitTool/unregisterVectors'
import { gitConfig } from '../../../src/Modules/Merge/Infrastructure/gitConfig'
import { LauncherFilesGateway } from '../../../src/Modules/Merge/Infrastructure/LauncherFilesGateway'
import { launcherPaths } from '../../../src/Modules/Merge/Infrastructure/launcherPaths'
import { sweptLeftovers } from '../../../src/Modules/Merge/Infrastructure/sweptLeftovers'
import type { Result } from '../../../src/Shared/Kernel/Result'
import { t } from '../../../src/Shared/Ui/Locale/t'

export const TOOL_NAME: string = MODULE_NAME
// What the diff launcher's folders are named with, and how long they are kept.
export const LEFTOVER_PREFIX: string = MODULE_PREFIX
export const LEFTOVER_TTL_MS: number = MODULE_TTL
// The line that marks a launcher as this app's own.
export const MARK: string = LAUNCHER_MARK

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

const pathsOf = (machine: Machine): ReturnType<typeof launcherPaths> =>
  launcherPaths({ ...machine, platform: machine.platform ?? process.platform })

export function diffLauncherPath(machine: Machine): string {
  return pathsOf(machine).diffLauncher
}

export function mergeLauncherPath(machine: Machine): string {
  return pathsOf(machine).mergeLauncher
}

export function diffLauncher(executable: string, entry?: string): string {
  return entry === undefined
    ? diffLauncherScript(executable)
    : diffLauncherScript(executable, entry)
}

export function mergeLauncher(executable: string, entry?: string): string {
  return entry === undefined
    ? mergeLauncherScript(executable)
    : mergeLauncherScript(executable, entry)
}

export function registerVectors(diffScript: string, mergeScript?: string): string[][] {
  return mergeScript === undefined
    ? moduleRegisterVectors(diffScript)
    : moduleRegisterVectors(diffScript, mergeScript)
}

// What git names as its default tools now.
export interface Defaults {
  readonly diffTool?: string
  readonly mergeTool?: string
}

export function unregisterVectors(defaults?: Defaults): string[][] {
  return defaults === undefined ? moduleUnregisterVectors() : moduleUnregisterVectors(defaults)
}

export interface Status {
  readonly isAvailable: boolean
  readonly isRegistered: boolean
  readonly target: string
}

function serviceOver(
  machine: Machine,
  git: Git,
  launched?: { executable: string; entry?: string }
): GitToolService {
  const platform = machine.platform ?? process.platform
  const isUnix = (): boolean => platform !== 'win32' && process.platform !== 'win32'
  return new GitToolService({
    configure: async (vector): Promise<{ isDone: boolean; output: string }> => {
      const { ok: isDone, stdout: output } = await git([...vector])
      return { isDone, output }
    },
    files: new LauncherFilesGateway(isUnix),
    place: () => ({
      ...pathsOf(machine),
      executable: launched?.executable ?? '',
      entry: launched?.entry ?? null
    })
  })
}

export function status(machine: Machine, git: Git): Promise<Status> {
  return serviceOver(machine, git).status()
}

// Done, or why not.
export type Outcome =
  { readonly isDone: true } | { readonly isDone: false; readonly reason: string }

// What the settings page says for the refusals it has words for.
const SAID: Readonly<Record<string, string>> = {
  'git-missing': 'gitToolSettings.gitMissing',
  occupied: 'gitToolSettings.occupied',
  'git-refused': 'gitToolSettings.gitRefused'
}

function outcomeOf(answer: Result<null, string>): Outcome {
  if (answer.ok) return { isDone: true }
  const key = SAID[answer.error]
  return { isDone: false, reason: key === undefined ? answer.error : t(key) }
}

export interface Installing extends Machine {
  readonly executable: string
  readonly entry?: string
}

export async function register(installing: Installing, git: Git): Promise<Outcome> {
  return outcomeOf(await serviceOver(installing, git, installing).register())
}

export async function unregister(machine: Machine, git: Git): Promise<Outcome> {
  return outcomeOf(await serviceOver(machine, git).unregister())
}

// How many folders the launcher left behind were removed.
export function sweep(folder: string, now?: number): number {
  return now === undefined ? sweptLeftovers(folder) : sweptLeftovers(folder, now)
}

// The real git, as the registration runs it.
export async function realGit(vector: string[]): Promise<GitAnswer> {
  const { isDone, output } = await gitConfig(vector)
  return { ok: isDone, stdout: output }
}
