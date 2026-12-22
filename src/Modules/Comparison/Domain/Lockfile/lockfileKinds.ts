import type { YamlParser } from './Lock'
import { parseComposerLock } from './parseComposerLock'
import { parseGoSum } from './parseGoSum'
import { parseNpmLock } from './parseNpmLock'
import { parsePnpmLock } from './parsePnpmLock'
import { parseYarnLock } from './parseYarnLock'
import type { ParsedLock } from './ParsedLock'

export interface LockfileKind {
  readonly name: string
  readonly kind: string
  readonly parse: (text: string, parseYaml: YamlParser) => ParsedLock | null
}

// Known by file name: a lockfile's name is its format.
export const LOCKFILE_KINDS: readonly LockfileKind[] = [
  { name: 'package-lock.json', kind: 'npm', parse: parseNpmLock },
  { name: 'npm-shrinkwrap.json', kind: 'npm', parse: parseNpmLock },
  { name: 'pnpm-lock.yaml', kind: 'pnpm', parse: parsePnpmLock },
  { name: 'yarn.lock', kind: 'yarn', parse: parseYarnLock },
  { name: 'go.sum', kind: 'go', parse: parseGoSum },
  { name: 'composer.lock', kind: 'composer', parse: parseComposerLock }
]
