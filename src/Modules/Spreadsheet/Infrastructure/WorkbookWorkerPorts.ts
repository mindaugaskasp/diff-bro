import type { WorkbookThread } from '../Application/Ports/WorkbookThread'

export interface WorkbookWorkerPorts {
  // A thread of its own for each workbook, stopped when it has answered.
  readonly spawn: () => WorkbookThread
  readonly timeoutMs: number
  // The same read on the caller's thread, for a build whose worker cannot load.
  readonly parseHere: (bytes: Uint8Array, maxInputBytes: number) => unknown[]
  readonly noteUnavailable: (fault: unknown) => void
}
