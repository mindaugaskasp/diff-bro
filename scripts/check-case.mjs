// Fails on two tracked paths that differ only in letter case (checkpoint, 2026-12-11).
// Read from git, because a case-insensitive disk shows only one of the two.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { caseClashes } from './lib/caseClashes.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const tracked = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  }
)
  .split('\0')
  .filter(Boolean)

const clashes = caseClashes(tracked)
if (clashes.length) {
  console.error(`\ncase: ${clashes.length} clash(es)\n`)
  for (const group of clashes) console.error(`  ✗ ${group.join('  ↔  ')}`)
  console.error('')
  process.exit(1)
}

console.log(`case: ${tracked.length} paths, none differ only in letter case — clean`)
