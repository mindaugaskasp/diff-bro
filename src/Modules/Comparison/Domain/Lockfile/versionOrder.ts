import { versionTriple } from './versionTriple'

// Negative when the first version is the older one. Versions order as
// numbers and not as strings, so 1.10.0 is not older than 1.9.0; two that
// cannot be read order as text.
export function versionOrder(first: string, second: string): number {
  const [older, newer] = [versionTriple(first), versionTriple(second)]
  if (!older || !newer) return first < second ? -1 : 1
  return older.major - newer.major || older.minor - newer.minor || older.patch - newer.patch
}
