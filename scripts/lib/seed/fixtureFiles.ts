import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { textPair } from './diffFixture.ts'
import { TEXT_FILES } from './textFiles.ts'
import type { SealedSpec } from './workerContract.ts'
import { WORKBOOK_FILES } from './workbookFiles.ts'

export function createFixtures(dir: string): void {
  mkdirSync(dir, { recursive: true })
  for (const [name, bytes] of Object.entries(WORKBOOK_FILES)) writeFileSync(join(dir, name), bytes)
  for (const [name, text] of Object.entries(TEXT_FILES)) {
    const path = join(dir, name)
    // A lockfile is known by its exact name, so the pair lives in two folders like two checkouts.
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text, 'utf8')
  }
}

const SEALED_SNAPSHOT = textPair(
  { name: 'sealed-before.json', content: '{ "n": 1 }' },
  { name: 'sealed-after.json', content: '{ "n": 2 }' }
)

// One for a single recipient and one for all, so "not for you" and the multi-recipient path both have a file.
export const SEALED_SPECS: readonly SealedSpec[] = [
  { name: 'Sealed for Alice', all: false, snapshot: SEALED_SNAPSHOT },
  { name: 'Sealed for all three', all: true, snapshot: SEALED_SNAPSHOT }
]
