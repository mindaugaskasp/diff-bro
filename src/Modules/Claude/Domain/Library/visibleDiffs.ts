import type { Entry } from './Entry'

function isLive(entry: Entry, now: number): boolean {
  const expiresAt = entry['expiresAt']
  return expiresAt === null || (typeof expiresAt === 'number' && expiresAt > now)
}

// A diff someone else sent is theirs, and one past its expiry is gone: neither
// is ever visible to Claude, whatever the grant allows.
export function visibleDiffs(entries: readonly Entry[], now: number): Entry[] {
  return entries.filter(
    (entry) => (entry['from'] === null || entry['from'] === undefined) && isLive(entry, now)
  )
}
