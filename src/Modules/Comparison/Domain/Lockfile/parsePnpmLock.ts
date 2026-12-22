import type { YamlParser } from './Lock'
import { recordOf } from '../Record/recordOf'
import { splitPackageKey } from './splitPackageKey'
import type { ParsedLock } from './ParsedLock'

// The guard the structure comparison uses too: an alias bomb must not
// expand.
const YAML_LIMITS = { maxAliasCount: 100 }
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies']

// Each name an importer asked for, and whether it was asked for as a dev
// dependency. The importers are the only place that says so.
function namesAsked(importer: unknown): { name: string; field: string }[] {
  return DEP_FIELDS.flatMap((field) =>
    Object.keys(recordOf(recordOf(importer)[field])).map((name) => ({ name, field }))
  )
}

function importerNames(importers: unknown): Map<string, boolean> {
  const direct = new Map<string, boolean>()
  const asked = Object.values(recordOf(importers)).flatMap(namesAsked)
  for (const { name, field } of asked) {
    direct.set(name, field === 'devDependencies' || direct.get(name) === true)
  }
  return direct
}

// A list is keyed by its positions, as the legacy reader keyed it.
const keyedOf = (packages: unknown): object =>
  typeof packages === 'object' && packages !== null ? packages : {}

// pnpm-lock.yaml: packages are keyed `name@version`.
export function parsePnpmLock(text: string, parseYaml: YamlParser): ParsedLock | null {
  const lock = recordOf(parseYaml(text, YAML_LIMITS))
  if (lock['packages'] === undefined || lock['packages'] === null) return null
  const direct = importerNames(lock['importers'])
  const packages = Object.keys(keyedOf(lock['packages'])).flatMap((key) => {
    const split = splitPackageKey(key)
    if (!split) return []
    const [isDirect, isDev] = [direct.has(split.name), direct.get(split.name) === true]
    return [{ ...split, isDirect, isDev, license: '', resolved: '' }]
  })
  return { packages, hasDirectSplit: true }
}
