import type { ServerEntry } from './serverEntryOf'

export type EntryStatus = 'absent' | 'current' | 'stale'

// Whether a config starts this copy of the app, another, or none.
export function entryStatus(entry: ServerEntry | null, setup: ServerEntry): EntryStatus {
  if (!entry) return 'absent'
  const isSame =
    entry.command === setup.command &&
    entry.args.length === setup.args.length &&
    entry.args.every((arg, index) => arg === setup.args[index])
  return isSame ? 'current' : 'stale'
}
