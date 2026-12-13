export interface LoggedFailure {
  readonly source: string
  readonly message?: unknown
  readonly stack?: unknown
  readonly context?: unknown
}

export interface CurrentLog {
  readonly path: string
  readonly content: string
}

interface LogFolder {
  readonly dir: string
  readonly isDefault: boolean
}

// The local log as the platform keeps it: a day's file in a folder the
// person may move.
export interface ErrorLogPorts {
  readonly append: (failure: LoggedFailure) => void
  readonly currentLog: () => CurrentLog
  readonly clear: () => void
  readonly reveal: () => Promise<void>
  readonly folder: () => LogFolder
  // The folder picked in a dialog over the asking window, or null.
  readonly chooseFolder: (caller: unknown) => Promise<string | null>
  readonly resetFolder: () => string
}
