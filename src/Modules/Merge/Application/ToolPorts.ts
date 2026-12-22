import type { GitConfig } from './Ports/GitConfig'
import type { LauncherFiles } from './Ports/LauncherFiles'
import type { ToolPlace } from './ToolPlace'

export interface ToolPorts {
  readonly configure: GitConfig
  readonly files: LauncherFiles
  readonly place: () => ToolPlace
}
