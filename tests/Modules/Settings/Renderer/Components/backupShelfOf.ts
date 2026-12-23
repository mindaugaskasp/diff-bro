import type { BackupCopy } from '../../../../../src/Modules/Settings/Domain/Backup/BackupCopy'
import type { BackupShelf } from '../../../../../src/Modules/Settings/Renderer/BackupShelf'
import type { RestoredCounts } from '../../../../../src/Modules/Settings/Renderer/RestoredCounts'

export interface ShelfDesk {
  readonly shelf: BackupShelf
  readonly asked: string[]
}

// Main's shelf of backups, holding the copies given; a restore answers the counts given.
export function backupShelfOf(
  copies: readonly BackupCopy[],
  counts: RestoredCounts | null = { diffs: 2, snippets: 3 }
): ShelfDesk {
  const held = { copies }
  const asked: string[] = []
  const shelf: BackupShelf = {
    readBackups: async () => Promise.resolve(held.copies),
    prune: async (days) => {
      asked.push(`prune ${String(days)}`)
      held.copies = held.copies.slice(0, 1)
      return Promise.resolve()
    },
    restore: async (name) => {
      asked.push(`restore ${name}`)
      return Promise.resolve(counts)
    },
    restart: async () => {
      asked.push('restart')
      return Promise.resolve()
    }
  }
  return { shelf, asked }
}
