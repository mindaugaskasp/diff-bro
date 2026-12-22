import type { BackupShelf, RestoredCounts } from '../../../Modules/Settings/renderer'
import { fieldOf } from '../WindowApi/fieldOf'

const restoredOf = (answer: unknown): RestoredCounts | null => {
  const diffs = fieldOf(answer, 'diffs')
  const snippets = fieldOf(answer, 'snippets')
  const isRestored = fieldOf(answer, 'ok') === true
  return isRestored && typeof diffs === 'number' && typeof snippets === 'number'
    ? { diffs, snippets }
    : null
}

export const backupShelf: BackupShelf = {
  readBackups: async () => window.api.listBackups(),
  prune: async (days) => {
    await window.api.pruneBackups(days)
  },
  restore: async (name) => restoredOf(await window.api.restoreBackup(name)),
  restart: async () => window.api.relaunch()
}
