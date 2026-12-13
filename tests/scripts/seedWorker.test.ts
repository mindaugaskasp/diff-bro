// seed-worker.cjs loads these under Node's own ESM loader, where an extensionless import is unresolvable.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve('src')
const WORKER = resolve('scripts/seed-worker.cjs')
const RELATIVE_IMPORT = /(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g

// A type-only import is stripped before the file runs, so it loads nothing.
const loadedSource = (file: string): string =>
  readFileSync(file, 'utf8').replaceAll(/^import type .*$/gm, '')

const relativeSpecifiers = (file: string): string[] =>
  [...loadedSource(file).matchAll(RELATIVE_IMPORT)].map((match) => match[1] ?? '')

function unresolvableImports(entry: string): string[] {
  const unresolvable: string[] = []
  const seen = new Set<string>()
  const visit = (file: string): void => {
    if (seen.has(file)) return
    seen.add(file)
    for (const specifier of relativeSpecifiers(file)) {
      const target = resolve(dirname(file), specifier)
      if (extname(specifier) && existsSync(target)) visit(target)
      else unresolvable.push(`${relative(SRC, file)} imports '${specifier}'`)
    }
  }
  visit(join(SRC, entry))
  return unresolvable
}

const workerEntries = (): string[] =>
  [...readFileSync(WORKER, 'utf8').matchAll(/import\(join\(src, '([^']+)'\)\)/g)].map(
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
        'Modules/Sharing/Infrastructure/Sealing/sealEntry.ts'
      ])
    )
  })

  it.for(workerEntries())('%s resolves without a bundler', (entry) => {
    expect(unresolvableImports(entry)).toEqual([])
  })
})
