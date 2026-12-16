// Every theme must keep its surface layers legible and distinct; the floors are a ratchet, never lowered.
import { componentPairFailures } from './lib/themeDepth/componentPairs.ts'
import { diagramStatusFailures } from './lib/themeDepth/diagramStatus.ts'
import { THEMES } from './lib/themeDepth/palette.ts'
import { rolePairFailures } from './lib/themeDepth/rolePairs.ts'
import { tagInkFailures } from './lib/themeDepth/tagInk.ts'

const failures = [
  ...rolePairFailures(),
  ...tagInkFailures(),
  ...diagramStatusFailures(),
  ...componentPairFailures()
]

if (failures.length > 0) {
  console.error(
    `\n✗ theme depth: ${String(failures.length)} violation(s) — a theme must keep its layers legible and distinct:\n`
  )
  for (const failure of failures) console.error('  ' + failure)
  console.error('\nFix the palette (surface roles in tokens.css); do not lower the floors.\n')
  process.exit(1)
}
console.log(`\n✓ theme depth ok (${String(THEMES.length)} themes)\n`)
