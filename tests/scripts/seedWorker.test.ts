// seedWorker.ts runs under Electron's own ESM loader, where an extensionless import is unresolvable.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { newIdentityKeys } from '../../src/Modules/Sharing/Infrastructure/Identity/newIdentityKeys'
import { shareFilename } from '../../src/Modules/Sharing/Infrastructure/Sealing/shareFilename'
import { z } from '../../src/Shared/Kernel/z'

const ROOT = resolve('.')
const SRC = resolve('src')
const WORKER = resolve('scripts/seedWorker.ts')
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g

// A type-only import is stripped before the file runs, so it loads nothing.
const loadedSource = (file: string): string =>
  readFileSync(file, 'utf8').replaceAll(/^import type .*$/gm, '')

const relativeSpecifiers = (file: string): string[] =>
  [...loadedSource(file).matchAll(RELATIVE_IMPORT)].map((match) => match[1] ?? '')

function unresolvableImports(start: string): string[] {
  const unresolvable: string[] = []
  const seen = new Set<string>()
  const visit = (file: string): void => {
    if (seen.has(file)) return
    seen.add(file)
    for (const specifier of relativeSpecifiers(file)) {
      const target = resolve(dirname(file), specifier)
      if (extname(specifier) && existsSync(target)) visit(target)
      else unresolvable.push(`${relative(ROOT, file)} imports '${specifier}'`)
    }
  }
  visit(start)
  return unresolvable
}

const workerEntries = (): string[] =>
  [...readFileSync(WORKER, 'utf8').matchAll(/from '\.\.\/src\/([^']+)'/g)].map(
    (match) => match[1] ?? ''
  )

describe('the src modules make local-seed loads standalone', () => {
  it('finds the entry modules the worker imports', () => {
    expect(workerEntries()).toEqual(
      expect.arrayContaining([
        'Modules/Vault/Infrastructure/recordedFolder.ts',
        'Modules/Vault/Infrastructure/sealText.ts',
        'Modules/Vault/Infrastructure/openText.ts',
        'Modules/Sharing/Infrastructure/Identity/newIdentityKeys.ts',
        'Modules/Sharing/Infrastructure/PublicKey/fingerprintOf.ts',
        'Modules/Sharing/Infrastructure/Sealing/sealEntry.ts',
        'Modules/Sharing/Infrastructure/Sealing/shareFilename.ts'
      ])
    )
  })

  it.for(workerEntries())('%s resolves without a bundler', (entry) => {
    expect(unresolvableImports(join(SRC, entry))).toEqual([])
  })

  it('the worker and the scripts it loads resolve without a bundler', () => {
    expect(unresolvableImports(WORKER)).toEqual([])
  })
})

const seedReport = z.object({
  error: z.string().optional(),
  sealed: z.array(z.string()).optional(),
  removed: z.number().optional()
})

const SEED_TAG = 'seed'
const KEY_PREFIX = 'Seed — '
const STUB = pathToFileURL(resolve('tests/scripts/fixtures/electronStub.ts')).href

const snapshot = {
  mode: 'files',
  left: { path: null, name: 'a.json', content: '{ "n": 1 }' },
  right: { path: null, name: 'b.json', content: '{ "n": 2 }' }
}

const seedPayload = (seedDir: string): object => ({
  clean: false,
  seedTag: SEED_TAG,
  keyPrefix: KEY_PREFIX,
  seedDir,
  palette: ['#e9687e'],
  snippets: [{ name: 'Query', language: 'sql', tags: [SEED_TAG], content: 'select 1' }],
  diffs: [
    {
      name: 'Config',
      createdAt: 1,
      expiresAt: null,
      tags: [SEED_TAG],
      payload: snapshot
    }
  ],
  recipients: [{ label: `${KEY_PREFIX}Alice`, email: 'alice@example.com', ...newIdentityKeys() }],
  sealed: [{ name: 'Sealed for all', all: true, snapshot }]
})

function runWorker(scratch: string, payload: object): z.infer<typeof seedReport> {
  const payloadPath = join(scratch, 'payload.json')
  const reportPath = join(scratch, 'result.json')
  writeFileSync(payloadPath, JSON.stringify(payload))
  rmSync(reportPath, { force: true })
  const profile = `--user-data-dir=${join(scratch, 'profile')}`
  try {
    execFileSync(process.execPath, ['--import', STUB, WORKER, profile, payloadPath, reportPath], {
      stdio: 'ignore'
    })
  } catch {
    // The worker reports a failure through its report file, as seed-local reads it.
  }
  return seedReport.parse(JSON.parse(readFileSync(reportPath, 'utf8')))
}

describe('a seed run against a scratch profile', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'diffbro-seed-test-'))
  afterEach(() => {
    rmSync(scratch, { recursive: true, force: true })
  })

  it('writes each sealed share under the name the app gives it, and --clean removes the seed', () => {
    const seedDir = join(scratch, 'seed-files')
    mkdirSync(seedDir)
    const seeded = runWorker(scratch, seedPayload(seedDir))

    expect(seeded.error).toBeUndefined()
    expect(seeded.sealed).toHaveLength(1)
    const [path = ''] = seeded.sealed ?? []
    const file: unknown = JSON.parse(readFileSync(path, 'utf8'))
    expect(basename(path)).toBe(
      shareFilename({ ciphertext: Reflect.get(Object(file), 'ciphertext') })
    )

    const cleaned = runWorker(scratch, {
      clean: true,
      seedTag: SEED_TAG,
      keyPrefix: KEY_PREFIX,
      seedDir
    })
    expect(cleaned).toMatchObject({ removed: 2 })
    expect(existsSync(seedDir)).toBe(false)
  })
})
