import type { FileStage } from './Ports/FileStage'
import type { Pasteboard } from './Ports/Pasteboard'
import type { ProgramRunner } from './Ports/ProgramRunner'

export interface FileCopyPorts {
  readonly stage: FileStage
  readonly pasteboard: Pasteboard
  readonly runProgram: ProgramRunner
  readonly platform: string
  // The environment the PowerShell hand-off inherits.
  readonly environment: () => Readonly<Record<string, string | undefined>>
}
