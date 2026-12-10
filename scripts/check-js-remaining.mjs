// The migration's progress bar and its ratchet: every JavaScript file left under
// src/ and tests/. A new one fails; a listed one that is gone fails until its
// entry is deleted. `--prune` deletes entries; nothing here can add one.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { JS_REMAINING } from './lib/jsRemaining.mjs'
import { listDrift } from './lib/shrinkOnly.mjs'
import { filesUnder } from './lib/sourceTree.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const LIST_FILE = 'scripts/lib/jsRemaining.mjs'
const found = filesUnder(root, ['src', 'tests'], ['.js', '.mjs', '.cjs', '.jsx'])
const { added, gone } = listDrift(JS_REMAINING, found)

if (process.argv.includes('--prune')) {
  const kept = JS_REMAINING.filter((file) => !gone.includes(file))
  const rows = kept.map((file) => `  '${file}'`).join(',\n')
  writeFileSync(
    fileURLToPath(new URL(`../${LIST_FILE}`, import.meta.url)),
    `// Generated once from the tree on 2026-12-10, then only ever shortened.\n// \`node scripts/check-js-remaining.mjs --prune\` drops entries whose file is gone.\nexport const JS_REMAINING = [\n${rows}\n]\n`
  )
  console.log(`js-remaining: pruned ${gone.length}, ${kept.length} left`)
  process.exit(0)
}

const findings = [
  ...added.map((file) => `new JavaScript file — write it in TypeScript: ${file}`),
  ...gone.map(
    (file) => `listed file is gone — delete it from ${LIST_FILE} (or run --prune): ${file}`
  )
]

if (findings.length) {
  console.error(`\njs-remaining: ${findings.length} finding(s)\n`)
  for (const finding of findings) console.error(`  ✗ ${finding}`)
  console.error('')
  process.exit(1)
}

console.log(`js-remaining: ${JS_REMAINING.length} JavaScript files left to convert — clean`)
