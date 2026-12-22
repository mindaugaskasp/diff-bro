import type { GrantRecord } from './GrantSeal'
import type { Logged } from './Logged'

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
