import type { BackupContents } from './BackupContents'
import { fieldOf } from './fieldOf'

// A file in the backup folder is read as untrusted, whatever its name says.
export function isBackup(parsed: unknown): parsed is BackupContents {
  return (
    fieldOf(parsed, 'format') === 'diffbro-backup/1' &&
    Array.isArray(fieldOf(fieldOf(parsed, 'vault'), 'entries')) &&
    Array.isArray(fieldOf(fieldOf(parsed, 'snippets'), 'entries'))
  )
}
