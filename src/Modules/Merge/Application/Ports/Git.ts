import type { Ran } from './Ran'
// git, run in a folder main chose with a vector the module built: never one
// assembled by a caller.
export interface Git {
  run(vector: readonly string[], folder: string): Promise<Ran>
  // The same with the output as bytes. Text is already a lossy decode, so
  // anything that lands on disk unchanged comes through here.
  runBytes(
    vector: readonly string[],
    folder: string
  ): Promise<{ readonly isDone: boolean; readonly bytes: Uint8Array }>
}
