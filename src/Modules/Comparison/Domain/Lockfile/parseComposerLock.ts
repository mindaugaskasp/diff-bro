import { recordOf } from '../Record/recordOf'
import type { LockPackage } from './LockPackage'
import type { ParsedLock } from './ParsedLock'

const textOf = (kept: unknown): string => (typeof kept === 'string' ? kept : '')

// A licence is a list here, because a package may be dual-licensed.
function licenseOf(stated: unknown): string {
  if (Array.isArray(stated)) return stated.filter((one) => typeof one === 'string').join(', ')
  return textOf(stated)
}

// "v1.2.3" is as common as "1.2.3" in this ecosystem, and "dev-main" is a
// branch pin that is a real version here. Which packages composer.json
// asked for is not in this file.
function packagesIn(packages: unknown, isDev: boolean): LockPackage[] {
  const entries: unknown[] = Array.isArray(packages) ? packages : []
  return entries.flatMap((stored) => {
    const entry = recordOf(stored)
    const [name, version] = [entry['name'], textOf(entry['version'])]
    if (typeof name !== 'string' || version === '') return []
    const resolved = textOf(recordOf(entry['dist'])['url'])
    return [
      { name, version, isDirect: false, isDev, license: licenseOf(entry['license']), resolved }
    ]
  })
}

// composer.lock: two lists and not a map, production and dev.
export function parseComposerLock(text: string): ParsedLock | null {
  const lock = recordOf(JSON.parse(text))
  const packages = [
    ...packagesIn(lock['packages'], false),
    ...packagesIn(lock['packages-dev'], true)
  ]
  return packages.length > 0 ? { packages, hasDirectSplit: false } : null
}
