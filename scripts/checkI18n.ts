// The i18n ratchet, run by `npm run check`: every t('…') key in src/ exists in en.json,
// en-XA.json is regenerated from en.json, and every key in en.json is used.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { catalogueKeys, dottedLiteralsIn, dynamicKeyLines, keysUsedIn } from './lib/i18nKeys.ts'
import { labelProblems } from './lib/labelRules.ts'
import { isStaleGenerated, pseudoTree } from './lib/pseudo.ts'
import { fileTextOrNull } from './lib/fileTextOrNull.ts'

interface Scan {
  readonly used: Set<string>
  readonly problems: string[]
  readonly dynamic: string[]
}

const root = fileURLToPath(new URL('..', import.meta.url))
const i18nDir = join(root, 'src/Shared/I18n')
const EXTENSIONS = ['.js', '.ts', '.vue', '.mjs']
const SHOWN_UNUSED = 8

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) return walk(full)
    return EXTENSIONS.some((extension) => name.endsWith(extension)) ? [full] : []
  })
}

function scanFile(file: string, known: ReadonlySet<string>, scan: Scan): void {
  const source = readFileSync(file, 'utf8')
  const where = relative(root, file)
  for (const key of keysUsedIn(source)) {
    scan.used.add(key)
    if (!known.has(key)) scan.problems.push(`${where}: unknown key ${JSON.stringify(key)}`)
  }
  // A key can also arrive as a plain value; only ones the catalogue has count.
  for (const literal of dottedLiteralsIn(source)) if (known.has(literal)) scan.used.add(literal)
  for (const { line, text } of dynamicKeyLines(source))
    scan.dynamic.push(`${where}:${String(line)}  ${text}`)
}

function unusedProblem(known: ReadonlySet<string>, used: ReadonlySet<string>): string[] {
  const unused = [...known].filter((key) => !used.has(key)).toSorted()
  if (unused.length === 0) return []
  const more = unused.length > SHOWN_UNUSED ? ' …' : ''
  const shown = unused.slice(0, SHOWN_UNUSED).join(', ')
  return [`${String(unused.length)} catalogue key(s) with no call site: ${shown}${more}`]
}

function staleProblem(catalogue: unknown): string[] {
  const expected = `${JSON.stringify(pseudoTree(catalogue), null, 2)}\n`
  const current = fileTextOrNull(join(i18nDir, 'en-XA.json'))
  if (!isStaleGenerated(current, expected)) return []
  return ['en-XA.json is stale — run `node scripts/pseudolocale.ts`']
}

function report(scan: Scan, known: ReadonlySet<string>): void {
  if (scan.dynamic.length > 0) {
    console.log(
      `i18n: ${String(scan.dynamic.length)} runtime-built key(s), not statically checkable:`
    )
    for (const line of scan.dynamic) console.log(`  ${line}`)
  }
  if (scan.problems.length > 0) {
    console.error(`i18n: ${String(scan.problems.length)} finding(s)\n`)
    for (const problem of scan.problems) console.error(`  ✗ ${problem}`)
    process.exit(1)
  }
  console.log(`i18n: ${String(known.size)} keys, ${String(scan.used.size)} used — clean`)
}

const catalogue: unknown = JSON.parse(readFileSync(join(i18nDir, 'en.json'), 'utf8'))
const known = new Set(catalogueKeys(catalogue))
const scan: Scan = { used: new Set(), problems: [], dynamic: [] }
for (const file of walk(join(root, 'src'))) scanFile(file, known, scan)
scan.problems.push(
  ...labelProblems(catalogue),
  ...staleProblem(catalogue),
  ...unusedProblem(known, scan.used)
)
report(scan, known)
