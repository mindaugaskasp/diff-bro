// Regenerates src/Shared/I18n/en-XA.json from en.json.
//
//   node scripts/pseudolocale.ts           write it
//   node scripts/pseudolocale.ts --check   fail if what is committed is stale
//
// The committed file is what ships: a key added to en.json without regenerating
// would otherwise fall back to English and silently look translated.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pseudoTree } from './lib/pseudo.ts'
import { fileTextOrNull } from './lib/fileTextOrNull.ts'

const dir = fileURLToPath(new URL('../src/Shared/I18n/', import.meta.url))
const target = join(dir, 'en-XA.json')
const catalogue: unknown = JSON.parse(readFileSync(join(dir, 'en.json'), 'utf8'))
const generated = `${JSON.stringify(pseudoTree(catalogue), null, 2)}\n`

if (!process.argv.includes('--check')) {
  writeFileSync(target, generated)
  console.log(`pseudolocale: wrote ${target}`)
  process.exit(0)
}
if (fileTextOrNull(target) !== generated) {
  console.error('pseudolocale: en-XA.json is stale — run `node scripts/pseudolocale.ts`')
  process.exit(1)
}
console.log('pseudolocale ok')
