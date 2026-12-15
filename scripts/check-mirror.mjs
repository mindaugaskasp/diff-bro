// A class under src/ needs a test at the mirrored path under tests/ (D25).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { untestedClasses } from './lib/mirror.mjs'
import { filesUnder } from './lib/sourceTree.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const sources = filesUnder(root, ['src'], ['.ts']).filter((file) => !file.endsWith('.d.ts'))
const missing = untestedClasses(
  sources,
  (file) => readFileSync(join(root, file), 'utf8'),
  (file) => existsSync(join(root, file))
)

if (missing.length) {
  console.error(`\nmirror: ${missing.length} finding(s)\n`)
  for (const { source, test } of missing) console.error(`  ✗ ${source} has no test at ${test}`)
  console.error('')
  process.exit(1)
}

console.log(
  `mirror: ${sources.length} TypeScript files under src/, every class has its test — clean`
)
