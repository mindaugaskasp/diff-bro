import type { Chunk } from './Chunk'
import type { Exit } from './Exit'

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
