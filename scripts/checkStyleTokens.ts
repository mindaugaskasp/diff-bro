// Guards the design system: component stylesheets resolve colors, type sizes, radii,
// motion, layers and off-state opacity through the tokens in src/Shared/Ui/GlobalStyles/tokens.css. A small
// script rather than a stylelint dependency: the dependency surface stays minimal.
//
// Escape hatches, used sparingly and with a reason:
//   * a `/* token-exempt: why */` comment on the line before the declaration
//   * files listed in EXEMPT_FILES below
import { readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GLOBAL_STYLES_DIR, discoveredStyleDirs } from './lib/featureDirs.ts'
import { motionViolations, stateViolations, tokenViolations } from './lib/styleRules.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const EXEMPT_FILES = new Set(['DiffViewer.global.css'])
// Only tokens.css may name a duration, a curve, a layer or an off-state opacity.
const SCALE_TOKENS = 'tokens.css'

const sheetsIn = (dir: string, isIncluded: (name: string) => boolean): string[] =>
  readdirSync(join(root, dir))
    .filter((name) => name.endsWith('.css') && isIncluded(name))
    .map((name) => join(dir, name))

const componentSheets = discoveredStyleDirs().flatMap((dir) =>
  sheetsIn(dir, (name) => !EXEMPT_FILES.has(name))
)
const globalSheets = sheetsIn(GLOBAL_STYLES_DIR, (name) => name !== SCALE_TOKENS)

const violations = [
  ...componentSheets.flatMap((file) => tokenViolations(root, file)),
  ...[...componentSheets, ...globalSheets].flatMap((file) => [
    ...motionViolations(root, file),
    ...stateViolations(root, file)
  ])
]
if (violations.length > 0) {
  console.error(
    `\nHardcoded style values (${String(violations.length)}) — these must go through tokens.css:\n`
  )
  for (const { file, line, text, rule } of violations) {
    console.error(`  ${relative('.', file)}:${String(line)}  ${text}`)
    console.error(`      ${rule.name}: ${rule.hint}`)
  }
  console.error('\nIf a literal is genuinely right, put `/* token-exempt: reason */` above it.\n')
  process.exit(1)
}
console.log(`style tokens ok (${String(componentSheets.length)} stylesheets)`)
