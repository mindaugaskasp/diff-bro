import { readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DRAFT_PREFIX } from './draftPrefix'
import { removeQuietly } from './removeQuietly'

// A draft this old is a crash leftover; a CLI running now has a fresh one,
// which must not be removed from under it.
const STALE_MS = 10 * 60 * 1000

function isStale(directory: string, now: number): boolean {
  return now - statSync(directory).mtimeMs > STALE_MS
}

// A temp directory that cannot be read is no reason to fail a launch.
export function sweepDrafts(now: number = Date.now()): void {
  try {
    const staged = readdirSync(tmpdir())
      .filter((name) => name.startsWith(DRAFT_PREFIX))
      .map((name) => join(tmpdir(), name))
    for (const directory of staged.filter((found) => isStale(found, now))) removeQuietly(directory)
  } catch {
    // Best effort.
  }
}
