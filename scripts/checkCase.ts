// Fails on two tracked paths that differ only in letter case (checkpoint, 2026-12-11).
// Read from git, because a case-insensitive disk shows only one of the two.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { caseClashes } from './lib/caseClashes.ts'
import { failWith } from './lib/failWith.ts'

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
failWith(
  `case: ${String(clashes.length)} clash(es)`,
  clashes.map((group) => group.join('  ↔  '))
)
console.log(`case: ${String(tracked.length)} paths, none differ only in letter case — clean`)
