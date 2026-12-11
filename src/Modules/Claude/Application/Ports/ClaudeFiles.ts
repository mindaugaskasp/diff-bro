import type { GrantRecord } from './GrantSeal'

// One call Claude made: when, which tool, and the name of what it touched.
// Never what was read.
export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

// The connection's own files. They live with the install, not the library:
// consent must not travel with a moved or restored data folder.
export interface ClaudeFiles {
  grantRecord(): unknown
  keepGrantRecord(record: GrantRecord): void
  logActivity(entry: Logged): void
  // Newest first.
  activity(): Logged[]
  clearActivity(): void
}
