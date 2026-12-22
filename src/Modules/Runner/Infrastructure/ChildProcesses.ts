import type { Child } from './Child'
// Under Node's own names: never a shell, and the console window hidden.
type SpawnOptions = Readonly<Record<'windowsHide', true>> &
  Readonly<Partial<Record<'detached', boolean>>> & {
    readonly env: Readonly<Record<string, string | undefined>>
    readonly cwd: string
    readonly stdio?: ['pipe', 'pipe', 'pipe']
  }

type Answered = (error: Error | null, stdout: string, stderr: string) => void

// node:child_process, by the two calls made. Neither is ever given a shell.
export interface ChildProcesses {
  readonly spawn: (
    exe: string,
    args: string[],
    options: SpawnOptions
  ) => Pick<Child, 'on'> & Partial<Child>
  readonly execFile: (
    ...asked: [
      exe: string,
      args: string[],
      options: SpawnOptions & { timeout: number },
      answered: Answered
    ]
  ) => unknown
}
