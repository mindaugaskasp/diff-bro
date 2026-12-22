// #332: fails on an exported interface that two or more files import from a file
// not named after it, and on one exported beside a class. Read from git.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { failWith } from './lib/failWith.ts'
import { KNOWN_STRAY_INTERFACES } from './lib/interfaceBaseline.ts'
import { sourceFacts, strayInterfaces } from './lib/interfaceHomes.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'src'],
  { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
)
  .split('\0')
  .filter((file) => /\.(ts|vue)$/.test(file) && !file.endsWith('.d.ts'))
  .filter((file) => existsSync(join(root, file)))

function targetOf(from: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  const bare = join(dirname(from), specifier).replaceAll('\\', '/')
  const tried = [bare, `${bare}.ts`, `${bare}/index.ts`]
  return tried.find((path) => /\.(ts|vue)$/.test(path) && existsSync(join(root, path))) ?? null
}

const found = strayInterfaces(
  files.map((file) => sourceFacts(file, readFileSync(join(root, file), 'utf8'), targetOf))
)
const known = new Set(KNOWN_STRAY_INTERFACES)
const keys = new Set(found.map(({ key }) => key))

failWith(`interfaces: ${String(found.length)} out of place`, [
  ...found
    .filter(({ key }) => !known.has(key))
    .map(({ key, reason }) => `${key} ${reason}; give it a file named after it`),
  ...KNOWN_STRAY_INTERFACES.filter((key) => !keys.has(key)).map(
    (key) => `${key} is in the baseline but no longer out of place; delete its key`
  )
])
console.log(
  `interfaces: ${String(files.length)} files, ${String(known.size)} known out of place, nothing new — clean`
)
