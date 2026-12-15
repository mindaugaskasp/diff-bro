// An error as the local log keeps it.
export interface ErrorRecord {
  readonly message: string
  readonly stack?: string | undefined
  readonly context: string
}
