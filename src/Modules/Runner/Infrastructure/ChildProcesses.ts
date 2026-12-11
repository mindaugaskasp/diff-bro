interface Pipe {
  setEncoding(encoding: 'utf8'): void
  on(event: 'data', listener: (raw: string) => void): unknown
}

// A started program, by what a run touches.
export interface Child {
  readonly pid?: number | undefined
  kill(signal: 'SIGKILL'): unknown
  readonly stdin: {
    on(event: 'error', listener: () => void): unknown
    end(text: string): unknown
  }
  readonly stdout: Pipe
  readonly stderr: Pipe
  on(
    event: 'error' | 'exit' | 'close',
    listener: (code: number | null, signal: string | null) => void
  ): unknown
}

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
