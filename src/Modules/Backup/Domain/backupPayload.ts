import type { BackupContents } from './BackupContents'
import { fieldOf } from './fieldOf'

const entriesOf = (store: unknown): unknown[] => {
  const entries = fieldOf(store, 'entries')
  return Array.isArray(entries) ? entries : []
}

// A diff that expires is left out on purpose: its reader asked it to die, and
// restoring it months later would quietly undo that.
const isKept = (entry: unknown): boolean => fieldOf(entry, 'expiresAt') === null

export function backupPayload(vault: unknown, snippets: unknown, moment: number): BackupContents {
  return {
    format: 'diffbro-backup/1',
    at: moment,
    vault: { entries: entriesOf(vault).filter(isKept) },
    snippets: { tags: fieldOf(snippets, 'tags') ?? {}, entries: entriesOf(snippets) }
  }
}
