import type { BackupCopy } from '../Domain/Backup/BackupCopy'

export interface RestoredCounts {
  readonly diffs: number
  readonly snippets: number
}

// The rolling backups main keeps. One is named by the name the shelf gave, never by a path.
export interface BackupShelf {
  readBackups: () => Promise<readonly BackupCopy[]>
  prune: (days: number) => Promise<void>
  // Null where main refused it.
  restore: (name: string) => Promise<RestoredCounts | null>
}
