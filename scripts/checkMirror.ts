// A class under src/ needs a test at the mirrored path under tests/ (D25).
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { failWith } from './lib/failWith.ts'
import { unmirroredE2eFolders } from './lib/e2eMirror.ts'
import { untestedClasses } from './lib/mirror.ts'
import { filesUnder } from './lib/sourceTree.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const sources = filesUnder(root, ['src'], ['.ts']).filter((file) => !file.endsWith('.d.ts'))
const missing = untestedClasses(
  sources,
  (file) => readFileSync(join(root, file), 'utf8'),
  (file) => existsSync(join(root, file))
)

const e2eFiles = filesUnder(root, ['tests/e2e'], ['.ts'])
const strays = unmirroredE2eFolders(e2eFiles, (folder) => {
  const path = join(root, folder)
  return existsSync(path) && statSync(path).isDirectory()
})

failWith(`mirror: ${String(missing.length + strays.length)} finding(s)`, [
  ...missing.map(({ source, test }) => `${source} has no test at ${test}`),
  ...strays.map((folder) => `${folder} names no folder under src/ (only Support/ may stand alone)`)
])
console.log(
  `mirror: ${String(sources.length)} TypeScript files under src/, every class has its test; ${String(e2eFiles.length)} e2e files sit in mirrored folders — clean`
)
