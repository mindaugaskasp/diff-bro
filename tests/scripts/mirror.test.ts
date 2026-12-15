import { describe, expect, it } from 'vitest'
import { mirroredTest, untestedClasses } from '../../scripts/lib/mirror.mjs'

const TREE: Record<string, string> = {
  'src/Shared/Kernel/DomainError.ts': 'export abstract class DomainError extends Error {}',
  'src/Modules/Vault/Domain/VaultEntry.ts': 'export class VaultEntry {}',
  'src/Modules/Vault/Domain/entryOf.ts': 'export function entryOf(): void {}',
  'src/Modules/Vault/Domain/Note.ts': '// export class Mentioned\nexport type Note = string'
}
const textOf = (file: string): string => TREE[file] ?? ''

describe('mirroredTest', () => {
  it('maps a source file to the same path under tests/', () => {
    expect(mirroredTest('src/Modules/Vault/Domain/VaultEntry.ts')).toBe(
      'tests/Modules/Vault/Domain/VaultEntry.test.ts'
    )
  })
})

describe('untestedClasses', () => {
  it('reports a class whose mirrored test is missing', () => {
    const tests = new Set(['tests/Shared/Kernel/DomainError.test.ts'])
    expect(untestedClasses(Object.keys(TREE), textOf, (file) => tests.has(file))).toEqual([
      {
        source: 'src/Modules/Vault/Domain/VaultEntry.ts',
        test: 'tests/Modules/Vault/Domain/VaultEntry.test.ts'
      }
    ])
  })

  it('is quiet when every class has its test', () => {
    expect(untestedClasses(Object.keys(TREE), textOf, () => true)).toEqual([])
  })

  it('asks nothing of a file that exports a function or a type', () => {
    const functionsOnly = [
      'src/Modules/Vault/Domain/entryOf.ts',
      'src/Modules/Vault/Domain/Note.ts'
    ]
    expect(untestedClasses(functionsOnly, textOf, () => false)).toEqual([])
  })
})
