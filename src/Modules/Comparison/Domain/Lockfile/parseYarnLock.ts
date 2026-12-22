import type { LockPackage } from './LockPackage'
import type { ParsedLock } from './ParsedLock'
// `"@vue/shared@3.4.21"` and `lodash@^4.0.0`: the last @ separates the
// range, so a scoped name keeps its own.
function nameFromSpec(spec: string): string {
  const bare = spec.trim().replaceAll(/^"|"$/gu, '')
  const split = bare.lastIndexOf('@')
  return split > 0 ? bare.slice(0, split) : bare
}

const isHeader = (line: string): boolean =>
  !line.startsWith(' ') && !line.startsWith('#') && line.endsWith(':')

// Every spec of a header resolves to one package, so the first names it.
function headerName(line: string): string {
  const specs = line.slice(0, -1)
  const comma = specs.indexOf(',')
  return nameFromSpec(comma === -1 ? specs : specs.slice(0, comma))
}

const VERSION_LINE = /^\s+version\s+"?([^"\s]+)"?/u

// A version line counts only inside a block that has named its package.
const versionIn = (line: string, name: string): string | undefined =>
  name === '' ? undefined : VERSION_LINE.exec(line)?.[1]

// yarn.lock v1 is a format of its own, not YAML.
export function parseYarnLock(text: string): ParsedLock | null {
  const packages: LockPackage[] = []
  let name = ''
  for (const line of text.split('\n').map((raw) => raw.trimEnd())) {
    const version = versionIn(line, name)
    if (isHeader(line)) name = headerName(line)
    else if (version !== undefined) {
      packages.push({ name, version, isDirect: false, isDev: false, license: '', resolved: '' })
      name = ''
    }
  }
  return packages.length > 0 ? { packages, hasDirectSplit: false } : null
}
