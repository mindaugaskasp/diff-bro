// seed-worker.cjs imports these src modules directly, under Node's own ESM
// loader rather than a bundler: an extensionless relative import anywhere in
// their graph is unresolvable there, and `make local-seed` dies at startup.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve('src')
const WORKER = resolve('scripts/seed-worker.cjs')
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g

function unresolvableImports(entry) {
  const bad = []
  const seen = new Set()
  const visit = (file) => {
    if (seen.has(file)) return
    seen.add(file)
    // A type-only import is stripped before the file runs, so it loads nothing.
    const source = readFileSync(file, 'utf-8').replace(/^import type .*$/gm, '')
    for (const [, spec] of source.matchAll(RELATIVE_IMPORT)) {
      const target = resolve(dirname(file), spec)
      if (!extname(spec) || !existsSync(target)) {
        bad.push(`${relative(SRC, file)} imports '${spec}'`)
        continue
      }
      visit(target)
    }
  }
  visit(join(SRC, entry))
  return bad
}

const workerEntries = () => {
  const src = readFileSync(WORKER, 'utf-8')
  return [...src.matchAll(/import\(join\(src, '([^']+)'\)\)/g)].map(([, name]) => name)
}

describe('the src modules make local-seed loads standalone', () => {
  it('finds the entry modules the worker imports', () => {
    expect(workerEntries()).toEqual(
      expect.arrayContaining([
        'Modules/Vault/Infrastructure/recordedFolder.ts',
        'Modules/Vault/Infrastructure/sealText.ts',
        'Modules/Vault/Infrastructure/openText.ts',
        'Modules/Sharing/Infrastructure/newIdentityKeys.ts',
        'Modules/Sharing/Infrastructure/fingerprintOf.ts',
        'Modules/Sharing/Infrastructure/sealEntry.ts'
      ])
    )
  })

  it.for(workerEntries())('%s resolves without a bundler', (entry) => {
    expect(unresolvableImports(entry)).toEqual([])
  })
})
