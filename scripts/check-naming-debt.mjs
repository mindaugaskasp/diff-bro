// Naming violations in JavaScript that has not been converted yet, one exact
// count per file. A file may not gain one, and a file that loses one fails until
// its number comes down. `--retighten` lowers numbers and drops cleared entries;
// nothing here can raise one. TypeScript gets no entry, ever: its violations
// fail ESLint outright.
//
// Usage: node scripts/check-naming-debt.mjs [--retighten] [file ...]
import { existsSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { NAMING_DEBT } from './lib/namingDebt.mjs'
import { LEGACY_GLOBS, namingViolations } from './lib/namingLint.mjs'
import { countDrift } from './lib/shrinkOnly.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const DEBT_FILE = 'scripts/lib/namingDebt.mjs'
const LEGACY = /^(src|tests)\/.*\.(js|vue)$/
const args = process.argv.slice(2)
const files = args.filter((arg) => !arg.startsWith('--')).filter((file) => LEGACY.test(file))
const isPartial = args.some((arg) => !arg.startsWith('--'))

const only = (record) =>
  isPartial
    ? Object.fromEntries(Object.entries(record).filter(([file]) => files.includes(file)))
    : record

const present = files.filter((file) => existsSync(new URL(`../${file}`, import.meta.url)))
const measured =
  isPartial && !present.length
    ? {}
    : await namingViolations(root, isPartial ? present : LEGACY_GLOBS)
const { grown, shrunk } = countDrift(only(NAMING_DEBT), measured)

if (args.includes('--retighten')) {
  if (isPartial) throw new Error('--retighten measures the whole tree; pass no files')
  const kept = Object.entries(NAMING_DEBT)
    .map(([file, allowed]) => [file, Math.min(allowed, measured[file] ?? 0)])
    .filter(([, count]) => count > 0)
  const rows = kept.map(([file, count]) => `  '${file}': ${count}`).join(',\n')
  writeFileSync(
    fileURLToPath(new URL(`../${DEBT_FILE}`, import.meta.url)),
    `// Measured once on 2026-12-10, then only ever lowered.\n// \`node scripts/check-naming-debt.mjs --retighten\` lowers numbers and drops cleared files.\n/** @type {Record<string, number>} */\nexport const NAMING_DEBT = {\n${rows}\n}\n`
  )
  console.log(`naming-debt: retightened ${Object.keys(NAMING_DEBT).length} → ${kept.length} files`)
  if (grown.length) console.error(`naming-debt: ${grown.length} file(s) grew and were NOT recorded`)
  process.exit(grown.length ? 1 : 0)
}

const findings = [
  ...grown.map(
    ({ file, allowed, actual }) =>
      `${file}: ${actual} naming violations, ${allowed} allowed — name the new one by the rules in eslint-rules/`
  ),
  ...shrunk.map(
    ({ file, allowed, actual }) =>
      `${file}: down to ${actual} from ${allowed} — lower it in ${DEBT_FILE} (or run --retighten)`
  )
]

if (findings.length) {
  console.error(`\nnaming-debt: ${findings.length} finding(s)\n`)
  for (const finding of findings) console.error(`  ✗ ${finding}`)
  console.error('')
  process.exit(1)
}

const total = Object.values(NAMING_DEBT).reduce((sum, count) => sum + count, 0)
console.log(
  isPartial
    ? `naming-debt: ${files.length} file(s) checked — clean`
    : `naming-debt: ${total} violations across ${Object.keys(NAMING_DEBT).length} files — clean`
)
