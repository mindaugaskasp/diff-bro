import { win32 } from 'node:path'
import type { ChildProcesses } from './ChildProcesses'
import type { Child } from './Child'

export interface Killing {
  readonly platform: string
  readonly spawn: ChildProcesses['spawn']
  readonly hasExited: boolean
}

// By absolute path: a bare name is searched for in the working directory first.
function taskkillPath(): string {
  return win32.join(process.env['SystemRoot'] ?? String.raw`C:\Windows`, 'System32', 'taskkill.exe')
}

function killWindowsTree(pid: number | undefined, spawn: ChildProcesses['spawn']): void {
  const options = { env: process.env, cwd: process.cwd(), windowsHide: true } as const
  const killer = spawn(taskkillPath(), ['/pid', String(pid), '/T', '/F'], options)
  killer.on('error', () => undefined)
}

// A group id of zero is the caller's own group, so only a real pid is ever
// turned into one: a program that never started has none.
function killGroup(child: Child): void {
  const { pid } = child
  if (pid === undefined || pid <= 0) {
    child.kill('SIGKILL')
    return
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    child.kill('SIGKILL')
  }
}

// The whole tree, not the one process: a script's own children must go too.
export function killTree(child: Child, { platform, spawn, hasExited }: Killing): void {
  if (platform !== 'win32') {
    killGroup(child)
    return
  }
  if (!hasExited) killWindowsTree(child.pid, spawn)
}
