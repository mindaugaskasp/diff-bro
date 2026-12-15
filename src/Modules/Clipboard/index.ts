import type { Route } from '../../Shared/Ipc/route'
import type { Result } from '../../Shared/Kernel/Result'
import { type CopyPathError, FileCopyService } from './Application/FileCopyService'
import type { StageError } from './Application/Ports/FileStage'
import type { Pasteboard } from './Application/Ports/Pasteboard'
import { canCopyAsFileRoute } from './Infrastructure/canCopyAsFileRoute'
import { copyAsFileRoute } from './Infrastructure/copyAsFileRoute'
import { copyTextRoute } from './Infrastructure/copyTextRoute'
import { readTextRoute } from './Infrastructure/readTextRoute'
import { runProgram } from './Infrastructure/runProgram'
import { StageDirectoryGateway } from './Infrastructure/StageDirectoryGateway'

export { clipboardFilePaths } from './Application/clipboardFilePaths'

export interface ClipboardPorts {
  readonly pasteboard: Pasteboard
  readonly platform: string
  // The OS temp directory, asked each time: it is where staged files live.
  readonly temporaryRoot: () => string
  readonly environment: () => Readonly<Record<string, string | undefined>>
  readonly onQuit: (listener: () => Promise<void>) => void
}

// What the rest of main may ask of the clipboard while it is still legacy.
export interface ClipboardModule {
  readonly routes: Route[]
  readonly stageFile: (name: string, bytes: Uint8Array) => Promise<Result<string, StageError>>
  readonly copyPath: (path: string) => Promise<Result<null, CopyPathError>>
}

// Swept on launch as well as on quit: a crash skips the quit sweep, and
// plaintext that survives a reboot in the temp directory is the failure that matters.
export function startClipboard(ports: ClipboardPorts): ClipboardModule {
  const stage = new StageDirectoryGateway(ports.temporaryRoot)
  const service = new FileCopyService({ ...ports, stage, runProgram })
  void stage.sweep()
  ports.onQuit(() => stage.sweep())
  return {
    routes: [
      copyTextRoute(ports.pasteboard),
      readTextRoute(ports.pasteboard),
      copyAsFileRoute(service),
      canCopyAsFileRoute(service)
    ],
    stageFile: (name, bytes) => stage.stage(name, bytes),
    copyPath: (path) => service.copyPath(path)
  }
}
