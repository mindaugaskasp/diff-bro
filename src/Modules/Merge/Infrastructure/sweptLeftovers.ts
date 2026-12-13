import { lstatSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { LEFTOVER_PREFIX } from '../Domain/GitTool/leftoverPrefix'
import { LEFTOVER_TTL_MS } from '../Domain/GitTool/leftoverTtlMs'

function namesIn(folder: string): string[] {
  try {
    return readdirSync(folder)
  } catch {
    return []
  }
}

// lstat, not stat: a planted link would otherwise be aged by what it points
// at.
function isStaleFolder(path: string, now: number): boolean {
  try {
    const found = lstatSync(path)
    return found.isDirectory() && now - found.mtimeMs >= LEFTOVER_TTL_MS
  } catch {
    return false
  }
}

function isRemoved(path: string): boolean {
  try {
    rmSync(path, { recursive: true, force: true })
    return true
  } catch {
    return false
  }
}

// Removes the diff launcher's folders once they are a day old, and answers
// how many. Bounded to folders the launcher itself named.
export function sweptLeftovers(folder: string, now: number = Date.now()): number {
  const own = namesIn(folder).filter((name) => name.startsWith(LEFTOVER_PREFIX))
  const stale = own.map((name) => join(folder, name)).filter((path) => isStaleFolder(path, now))
  return stale.filter(isRemoved).length
}
