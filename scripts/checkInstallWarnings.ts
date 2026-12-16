// CI safeguard: scan an `npm ci` log for deprecation / engine warnings and fail
// on anything not explicitly acknowledged. A new offender breaks the build until
// a human looks at it and either fixes it or consciously signs it off.
//
// Usage: node scripts/checkInstallWarnings.ts <npm-ci-log-file>
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  PackageLockSchema,
  installedFromLock,
  staleAcknowledgements,
  unexpectedWarnings,
  warningLines
} from './lib/installWarnings.ts'

const ALLOWLIST = 'scripts/lib/installWarnings.ts'

function checkLock(): void {
  const lockPath = fileURLToPath(new URL('../package-lock.json', import.meta.url))
  const lock: unknown = JSON.parse(readFileSync(lockPath, 'utf8'))
  const stale = staleAcknowledgements(installedFromLock(PackageLockSchema.parse(lock)))
  if (stale.length === 0) return
  console.error('\nAcknowledged install warnings that no longer match anything installed:\n')
  for (const entry of stale) console.error(`  ${entry}`)
  console.error(`\ndelete them from ACKNOWLEDGED in ${ALLOWLIST}.\n`)
  process.exit(1)
}

function checkLog(log: string): void {
  const unexpected = unexpectedWarnings(log)
  if (unexpected.length === 0) return
  console.error('\nUnexpected install warnings (not in the acknowledged allowlist):\n')
  for (const line of unexpected) console.error(`  ${line.trim()}`)
  console.error(
    '\nFix the dependency, or — if it is a reviewed build-time-only transitive —\n' +
      `add it to ACKNOWLEDGED in ${ALLOWLIST} with a note.\n`
  )
  process.exit(1)
}

const logPath = process.argv[2]
if (logPath === undefined) {
  console.error('usage: checkInstallWarnings.ts <npm-ci-log-file>')
  process.exit(2)
}
// A ratchet in both directions: a new deprecation fails, and so does an acknowledgement whose package left.
checkLock()
const log = readFileSync(logPath, 'utf8')
checkLog(log)
console.log(
  `Install-warning guard: OK (${String(warningLines(log).length)} warning(s), all acknowledged as build-time-only).`
)
