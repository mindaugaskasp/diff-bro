import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { diffLauncherScript } from '../Domain/GitTool/diffLauncherScript'
import { mergeLauncherScript } from '../Domain/GitTool/mergeLauncherScript'
import { registerVectors } from '../Domain/GitTool/registerVectors'
import { TOOL_NAME } from '../Domain/GitTool/toolName'
import { unregisterVectors } from '../Domain/GitTool/unregisterVectors'
import type { GitConfig } from './Ports/GitConfig'
import type { LauncherFiles } from './Ports/LauncherFiles'
import type { ToolPlace } from './ToolPlace'

export interface ToolPorts {
  readonly configure: GitConfig
  readonly files: LauncherFiles
  readonly place: () => ToolPlace
}

export interface ToolStatus {
  readonly isAvailable: boolean
  readonly isRegistered: boolean
  readonly target: string
}

const messageOf = (fault: unknown): string =>
  fault instanceof Error ? fault.message : String(fault)

// Registers this app with git as its diff tool and merge tool: two launcher
// scripts, and the `git config` that points at them. git is run with a fixed
// vector and never a shell; git owns the format of its config file.
export class GitToolService {
  public constructor(private readonly ports: ToolPorts) {}

  public async status(): Promise<ToolStatus> {
    const { configure, place } = this.ports
    const target = place().diffLauncher
    const version = await configure(['--version'])
    const command = await configure(['config', '--global', '--get', `difftool.${TOOL_NAME}.cmd`])
    const isPointedHere = command.isDone && command.output.includes(target)
    return { isAvailable: version.isDone, isRegistered: version.isDone && isPointedHere, target }
  }

  public async register(): Promise<Result<null, string>> {
    const { configure, place } = this.ports
    const where = place()
    if (!(await configure(['--version'])).isDone) return err('git-missing')
    const refusal = this.launcherRefusal(where)
    if (refusal !== null) return err(refusal)
    for (const vector of registerVectors(where.diffLauncher, where.mergeLauncher)) {
      if (!(await configure(vector)).isDone) return err('git-refused')
    }
    return ok(null)
  }

  // A default is cleared only while it still names this app.
  public async unregister(): Promise<Result<null, string>> {
    const { configure, files, place } = this.ports
    const diffTool = (await configure(['config', '--global', '--get', 'diff.tool'])).output
    const mergeTool = (await configure(['config', '--global', '--get', 'merge.tool'])).output
    for (const vector of unregisterVectors({ diffTool, mergeTool })) await configure(vector)
    try {
      files.removeOwn(place().diffLauncher)
      files.removeOwn(place().mergeLauncher)
    } catch (fault) {
      return err(messageOf(fault))
    }
    return ok(null)
  }

  // Why the launchers were not written, or null once they are.
  private launcherRefusal(where: ToolPlace): string | null {
    const { files } = this.ports
    try {
      if (files.isOccupied(where.diffLauncher) || files.isOccupied(where.mergeLauncher)) {
        return 'occupied'
      }
      files.keepScript(where.diffLauncher, diffLauncherScript(where.executable, where.entry))
      files.keepScript(where.mergeLauncher, mergeLauncherScript(where.executable, where.entry))
      return null
    } catch (fault) {
      return messageOf(fault)
    }
  }
}
