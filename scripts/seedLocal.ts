// `make local-seed`: fills YOUR install with test data, on the host, because the target is the real
// profile. Everything needing the vault key happens in seedWorker.ts. It merges: every entry
// carries the seed tag, which is what lets --clean remove exactly this. Diff Bro must be closed.
import { statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SEALED_SPECS, createFixtures } from './lib/seed/fixtureFiles.ts'
import { SEED_TAG, localDiffs, localSnippets } from './lib/seed/localLibrary.ts'
import { MANY_KEYS, SEED_KEY_PREFIX, seedRecipients } from './lib/seed/seedRecipients.ts'
import { createStreamedPair } from './lib/seed/streamedPair.ts'
import { TAG_PALETTE } from './lib/seed/tagPalette.ts'
import type { RecipientSeed, SeedPayload, SeedReport } from './lib/seed/workerContract.ts'
import { runWorker } from './lib/seed/workerLaunch.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
// Gitignored, and no leading dot: Finder hides those, and these files exist to be opened.
const SEED_DIR_OVERRIDE = process.env['SEED_DIR'] ?? ''
const SEED_DIR = SEED_DIR_OVERRIDE === '' ? join(ROOT, 'seed-files') : SEED_DIR_OVERRIDE
const isWholeOrg = process.argv.includes('--many-keys')

function workerReport(payload: SeedPayload): SeedReport {
  const report = runWorker(payload)
  if (report.error !== undefined) throw new Error(report.error)
  return report
}

function clean(): void {
  const scope = { seedTag: SEED_TAG, keyPrefix: SEED_KEY_PREFIX, seedDir: SEED_DIR }
  const report = workerReport({ clean: true, ...scope })
  console.log(
    `Removed ${String(report.removed)} seeded entries, ${String(report.keys)} seeded trusted keys, and ${SEED_DIR}.`
  )
}

const keySummary = (recipients: readonly RecipientSeed[]): string =>
  isWholeOrg
    ? '. Pass --many-keys off to go back to three.'
    : `: ${recipients.map((recipient) => recipient.label).join(', ')}. Pass --many-keys for ${String(MANY_KEYS)}.`

const megabytes = (path: string): string => (statSync(path).size / 1024 / 1024).toFixed(1)

function reportFill(
  report: SeedReport,
  recipients: readonly RecipientSeed[],
  streamed: string[]
): void {
  const withMail = recipients.filter((recipient) => recipient.email).length
  console.log(
    `Seeded ${String(report.snippets)} snippets and ${String(report.diffs)} diffs (tagged "${SEED_TAG}").`
  )
  console.log(`Kept ${String(report.kept)} entries that were already there.`)
  console.log(
    `Added ${String(report.keys)} trusted keys (${String(withMail)} with an email address)${keySummary(recipients)}`
  )
  console.log(`Data directory: ${String(report.dataDir)}`)
  console.log(`Files to open: ${SEED_DIR}`)
  const sizes = streamed.map((path) => `${basename(path)} ${megabytes(path)} MB`)
  console.log(`Streamed pair (open both to exercise it): ${sizes.join(', ')}`)
  if (report.sealed?.length) console.log(`Sealed shares: ${report.sealed.join(', ')}`)
  console.log('\nStart Diff Bro to see them. "make local-seed-clean" takes it all back out.')
}

function fill(): void {
  createFixtures(SEED_DIR)
  const streamed = createStreamedPair(SEED_DIR)
  const recipients = seedRecipients(isWholeOrg)
  const report = workerReport({
    clean: false,
    seedTag: SEED_TAG,
    keyPrefix: SEED_KEY_PREFIX,
    palette: [...TAG_PALETTE],
    seedDir: SEED_DIR,
    snippets: localSnippets().map((snippet) => ({ ...snippet, tags: [...snippet.tags] })),
    diffs: localDiffs(Date.now()).map((diff) => ({ ...diff, tags: [...diff.tags] })),
    recipients,
    sealed: [...SEALED_SPECS]
  })
  reportFill(report, recipients, streamed)
}

try {
  if (process.argv.includes('--clean')) clean()
  else fill()
} catch (error) {
  console.error(`local-seed: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
