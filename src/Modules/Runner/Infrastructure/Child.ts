import type { Pipe } from './Pipe'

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
