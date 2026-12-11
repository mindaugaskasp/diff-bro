export interface Chunk {
  readonly stream: 'out' | 'err'
  readonly text: string
}

export interface Exit {
  readonly reason: 'exit' | 'stopped' | 'timeout' | 'output-limit' | 'spawn-error'
  readonly code: number | null
  readonly signal: string | null
  readonly ms: number
}

export interface Spawning {
  readonly exe: string
  readonly args: readonly string[]
  readonly stdin: string
  // Zero is no limit; absent is two minutes.
  readonly timeoutMs?: number | undefined
  readonly maxOutputBytes?: number | undefined
  readonly onOutput: (chunk: Chunk) => void
  readonly onExit: (exit: Exit) => void
}

export interface RunControl {
  stop(): void
}

// The one place a program is started: no shell, a fixed argv, the code on stdin.
export interface ProgramRunner {
  start(spawning: Spawning): RunControl
  // What a program prints when asked its version, or null when it fails.
  versionOutput(exe: string): Promise<string | null>
}
