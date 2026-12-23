import type { BackupCopy } from '../Domain/Backup/BackupCopy'
import type { RestoredCounts } from './RestoredCounts'

// The rolling backups main keeps. One is named by the name the shelf gave, never by a path.
export interface BackupShelf {
  readBackups: () => Promise<readonly BackupCopy[]>
  prune: (days: number) => Promise<void>
  // Null where main refused it.
  restore: (name: string) => Promise<RestoredCounts | null>
  // What was restored is read at launch, so the app starts again to show it.
  restart: () => Promise<unknown>
}
