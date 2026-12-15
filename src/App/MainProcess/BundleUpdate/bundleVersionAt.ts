import { readFileSync, statSync } from 'node:fs'
import { bundleVersionOf } from './bundleVersionOf'
import { MAX_PLIST_BYTES } from './maxPlistBytes'

// The bundle's version on disk; none while it is missing, oversized or
// unreadable.
export function bundleVersionAt(plistPath: string): string | null {
  try {
    if (statSync(plistPath).size > MAX_PLIST_BYTES) return null
    return bundleVersionOf(readFileSync(plistPath, 'utf8'))
  } catch {
    return null
  }
}
