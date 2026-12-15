import { describe, expect, it } from 'vitest'
import { parseStructured } from '../../../../../src/Modules/Comparison/Domain/Structure/parseStructured'
import type { StructureReaders } from '../../../../../src/Modules/Comparison/Domain/Structure/StructureReaders'
import { structuredKind } from '../../../../../src/Modules/Comparison/Domain/Structure/structuredKind'
import { err } from '../../../../../src/Shared/Kernel/err'
import { ok } from '../../../../../src/Shared/Kernel/ok'

const readers = (over: Partial<StructureReaders> = {}): StructureReaders => ({
  parseYaml: (text) => ({ read: text }),
  parseXml: () => ({ error: 'no xml here' }),
  detectFormat: () => null,
  ...over
})

const parseYaml = (): never => {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- a parser may throw anything
  throw 'thrown as text'
}

const detectFormat = (text: string): { kind: string; isValid: boolean } => ({
  kind: 'json',
  isValid: text !== '{'
})

describe('a structured text read', () => {
  it('reads what is not text as empty text', () => {
    expect(parseStructured(undefined, 'yaml', readers())).toEqual(ok({ read: '' }))
    expect(parseStructured(7, 'json', readers()).ok).toBe(false)
  })

  it('says why in the words of whatever the reader threw', () => {
    expect(parseStructured('a: 1', 'yaml', readers({ parseYaml }))).toEqual(err('thrown as text'))
    expect(parseStructured('<a/>', 'xml', readers())).toEqual(err('no xml here'))
    expect(parseStructured('a', 'toml', readers())).toEqual(err('Unsupported format: toml'))
  })
})

describe('the format two sides share', () => {
  it('is none where a side is told to be malformed', () => {
    const told = readers({ detectFormat })
    expect(structuredKind({ content: '{}' }, { content: '[]' }, told)).toBe('json')
    expect(structuredKind({ content: '{' }, { content: '{}' }, told)).toBeNull()
  })
})
