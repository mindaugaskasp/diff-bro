import { recordOf } from '../Record/recordOf'
import type { LockPackage } from './LockPackage'
import type { ParsedLock } from './ParsedLock'

const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies']
const NODE_MODULES = 'node_modules/'

const textOf = (kept: unknown): string => (typeof kept === 'string' ? kept : '')

// "node_modules/a/node_modules/@scope/b" is b, not the path it was hoisted
// to.
function nameFromPath(path: string): string {
  const last = path.lastIndexOf(NODE_MODULES)
  return last === -1 ? '' : path.slice(last + NODE_MODULES.length)
}

function directNames(root: unknown): Set<string> {
  const manifest = recordOf(root)
  return new Set(DEP_FIELDS.flatMap((field) => Object.keys(recordOf(manifest[field]))))
}

// The root itself is the manifest and not a dependency; a link is a
// workspace pointer whose real entry is under its own path.
function packageAt(
  ...[path, stored, direct]: [string, unknown, ReadonlySet<string>]
): LockPackage[] {
  const entry = recordOf(stored)
  const name = nameFromPath(path)
  const { version } = entry
  if (name === '' || Boolean(entry['link']) || typeof version !== 'string') return []
  // Only the root copy can be the one the manifest asked for: a package
  // installed twice matches by name at both paths.
  const isDirect = path === `${NODE_MODULES}${name}` && direct.has(name)
  const [license, resolved] = [textOf(entry['license']), textOf(entry['resolved'])]
  return [{ name, version, isDirect, isDev: entry['dev'] === true, license, resolved }]
}

// Version 1 nests a dependency's own dependencies inside it. Nothing is
// marked direct: its top level is the hoisted tree, which holds transitive
// packages too, and saying otherwise would be a guess shown as a fact.
function treePackages(tree: unknown): LockPackage[] {
  return Object.entries(recordOf(tree)).flatMap(([name, stored]) => {
    const entry = recordOf(stored)
    const { version } = entry
    if (typeof version !== 'string') return []
    const resolved = textOf(entry['resolved'])
    const own = {
      name,
      version,
      isDirect: false,
      isDev: entry['dev'] === true,
      license: '',
      resolved
    }
    return [own, ...treePackages(entry['dependencies'])]
  })
}

const isRecord = (kept: unknown): boolean => typeof kept === 'object' && kept !== null

// package-lock.json and npm-shrinkwrap.json, in both shapes: versions 2 and
// 3 carry a flat map keyed by install path, version 1 a nested tree. Null
// for text that is not a lockfile of either shape.
export function parseNpmLock(text: string): ParsedLock | null {
  const lock = recordOf(JSON.parse(text))
  const { packages, dependencies } = lock
  if (isRecord(packages)) {
    const flat = recordOf(packages)
    const direct = directNames(flat[''])
    const listed = Object.entries(flat).flatMap(([path, entry]) => packageAt(path, entry, direct))
    return { packages: listed, hasDirectSplit: true }
  }
  return isRecord(dependencies)
    ? { packages: treePackages(dependencies), hasDirectSplit: false }
    : null
}
