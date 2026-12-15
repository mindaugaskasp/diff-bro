export interface VersionTriple {
  readonly major: number
  readonly minor: number
  readonly patch: number
}

const isWhole = (part: number): boolean => Number.isInteger(part) && part >= 0

// A leading v, a prerelease tag and build metadata all decorate a version
// without changing which release it is.
function partsOf(version: unknown): string[] {
  const stated = typeof version === 'string' ? version : ''
  const [bare = ''] = stated.trim().replace(/^v/iu, '').split(/[-+]/u)
  return bare.split('.')
}

// Null for what is not a version; a missing patch is zero.
export function versionTriple(version: unknown): VersionTriple | null {
  const parts = partsOf(version)
  const numbers = parts.slice(0, 3).map(Number)
  if (parts.length < 2 || !numbers.every(isWhole)) return null
  const [major = 0, minor = 0, patch = 0] = numbers
  return { major, minor, patch }
}
