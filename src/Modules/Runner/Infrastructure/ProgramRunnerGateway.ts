import type { ProgramRunner } from '../Application/Ports/ProgramRunner'
import { childPlacement } from './childPlacement'
import { ChildRunAdapter } from './ChildRunAdapter'
import { killTree } from './killTree'
import type { RunControl } from '../Application/Ports/RunControl'
import type { Spawning } from '../Application/Ports/Spawning'
import type { Child } from './Child'
import type { RunnerHost } from './RunnerHost'

const VERSION_TIMEOUT_MS = 5000
const INERT_PIPE = { setEncoding: (): void => undefined, on: (): void => undefined }

// A program that could not start has no streams; its one event is the error.
function wholeChild(started: Pick<Child, 'on'> & Partial<Child>): Child {
  return {
    pid: started.pid,
    kill: (signal) => started.kill?.(signal),
    stdin: started.stdin ?? { on: (): void => undefined, end: (): void => undefined },
    stdout: started.stdout ?? INERT_PIPE,
    stderr: started.stderr ?? INERT_PIPE,
    on: (event, listener) => started.on(event, listener)
  }
}

// spawn and execFile, behind the one gateway that may call them: no shell, the
// console window hidden, the home folder as the working directory.
export class ProgramRunnerGateway implements ProgramRunner {
  public constructor(private readonly host: RunnerHost) {}

  public start(spawning: Spawning): RunControl {
    const { spawn, platform } = this.host
    const child = wholeChild(
      spawn(spawning.exe, [...spawning.args], {
        ...childPlacement(),
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        // Its own process group, so the whole tree can be killed at once.
        detached: platform !== 'win32'
      })
    )
    return new ChildRunAdapter(child, spawning, (hasExited) => {
      killTree(child, { platform, spawn, hasExited })
    })
  }

  // Null also turns away the Windows Store's python.exe stub, which exits non-zero.
  public async versionOutput(exe: string): Promise<string | null> {
    const options = { ...childPlacement(), timeout: VERSION_TIMEOUT_MS, windowsHide: true } as const
    return new Promise((resolve) => {
      this.host.execFile(exe, ['--version'], options, (error, stdout, stderr) => {
        resolve(error ? null : `${stdout}\n${stderr}`)
      })
    })
  }
}
