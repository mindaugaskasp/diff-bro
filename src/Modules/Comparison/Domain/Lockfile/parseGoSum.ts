import type { LockPackage } from './LockPackage'
import type { ParsedLock } from './ParsedLock'
// go.sum: two lines a module, one for the zip and one for its go.mod. The
// module is what changed; the pair of hashes is not.
function moduleOf(line: string): LockPackage | null {
  const [name = '', pinned = ''] = line.trim().split(/\s+/u)
  if (name === '' || !pinned.startsWith('v')) return null
  // `v1.2.3/go.mod` is the same module at the same version.
  const version = pinned.replace(/\/go\.mod$/u, '')
  return { name, version, isDirect: false, isDev: false, license: '', resolved: '' }
}

export function parseGoSum(text: string): ParsedLock | null {
  const seen = new Map<string, LockPackage>()
  for (const line of text.split('\n')) {
    const found = moduleOf(line)
    if (found && !seen.has(found.name)) seen.set(found.name, found)
  }
  return seen.size > 0 ? { packages: [...seen.values()], hasDirectSplit: false } : null
}
