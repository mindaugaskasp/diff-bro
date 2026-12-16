import { err } from '../../../Shared/Kernel/err'
import { fileNameOf } from '../../../Shared/Kernel/fileNameOf'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { fileFlavours } from './fileFlavours'
import type { FileStage, StageError } from './Ports/FileStage'
import type { Pasteboard } from './Ports/Pasteboard'
import type { ProgramRunner } from './Ports/ProgramRunner'
import { WIN_CLIP_PATH_ENV } from './winClipPathEnv'
import { windowsFileDropListCommand } from './windowsFileDropListCommand'

export type CopyPathError = 'unsupported' | 'clipboard-failed'

export interface FileCopyPorts {
  readonly stage: FileStage
  readonly pasteboard: Pasteboard
  readonly runProgram: ProgramRunner
  readonly platform: string
  // The environment the PowerShell hand-off inherits.
  readonly environment: () => Readonly<Record<string, string | undefined>>
}

const POWERSHELL_TIMEOUT_MS = 10_000
const PROBE_PATH = '/x'

// Copy as file: bytes become a staged path, and the path becomes the
// platform's file flavours on the clipboard.
export class FileCopyService {
  public constructor(private readonly ports: FileCopyPorts) {}

  public canCopy(): boolean {
    return fileFlavours({ paths: [PROBE_PATH], platform: this.ports.platform }).length > 0
  }

  // Puts an already-staged path on the clipboard as a file.
  public async copyPath(path: string): Promise<Result<null, CopyPathError>> {
    if (this.ports.platform === 'win32') return this.copyPathWindows(path)
    const flavours = fileFlavours({ paths: [path], platform: this.ports.platform })
    if (flavours.length === 0) return err('unsupported')
    this.ports.pasteboard.clear()
    for (const { format, buffer } of flavours) this.ports.pasteboard.putFlavour(format, buffer)
    return ok(null)
  }

  // Stages bytes under a display name and copies that file. Answers with the
  // name it was staged under.
  public async copyBytes(
    name: string,
    bytes: Uint8Array
  ): Promise<Result<string, StageError | CopyPathError>> {
    const staged = await this.ports.stage.stage(name, bytes)
    if (!staged.ok) return staged
    const copied = await this.copyPath(staged.value)
    return copied.ok ? ok(fileNameOf(staged.value)) : copied
  }

  // The path is passed by environment and never on the command line, so nothing
  // a renderer supplied reaches a command string. A missing PowerShell or
  // Constrained Language Mode fails here, closed.
  private async copyPathWindows(path: string): Promise<Result<null, CopyPathError>> {
    const environment = this.ports.environment()
    const { command, args } = windowsFileDropListCommand(environment['SystemRoot'])
    try {
      await this.ports.runProgram(command, args, {
        env: { ...environment, [WIN_CLIP_PATH_ENV]: path },
        timeout: POWERSHELL_TIMEOUT_MS
      })
      return ok(null)
    } catch {
      return err('clipboard-failed')
    }
  }
}
