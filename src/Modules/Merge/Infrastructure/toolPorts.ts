import type { ToolPorts } from '../Application/GitToolService'
import type { GitConfig } from '../Application/Ports/GitConfig'
import type { ToolPlace } from '../Application/ToolPlace'
import { LauncherFilesGateway } from './LauncherFilesGateway'
import { launcherPaths } from './launcherPaths'
import type { MergePorts } from './MergePorts'

// What registering needs of the machine the launchers are installed on.
export function toolPorts({ installing }: MergePorts, configure: GitConfig): ToolPorts {
  const isUnix = (): boolean => installing().platform !== 'win32' && process.platform !== 'win32'
  return {
    configure,
    files: new LauncherFilesGateway(isUnix),
    place: (): ToolPlace => {
      const { executable, entry, ...machine } = installing()
      return { ...launcherPaths(machine), executable, entry }
    }
  }
}
