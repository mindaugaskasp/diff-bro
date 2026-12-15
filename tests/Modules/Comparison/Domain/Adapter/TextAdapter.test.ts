import { describe, expect, it } from 'vitest'
import { TextAdapter } from '../../../../../src/Modules/Comparison/Domain/Adapter/TextAdapter'

const seen: string[] = []
const adapter = new TextAdapter((text) => {
  seen.push(text)
  return 'detected'
})

describe('the text adapter', () => {
  it('claims every file', () => {
    expect([adapter.id, adapter.isMatch()]).toEqual(['text', true])
  })

  it('asks for the language only where the name does not say, and only of the start of the text', () => {
    seen.length = 0
    expect(adapter.comparableOf({ name: 'a.ts', content: 'x' })).toEqual({
      kind: 'text',
      text: 'x',
      language: 'typescript'
    })
    expect(seen).toEqual([])
    const long = 'x'.repeat(50_001)
    expect(adapter.comparableOf({ name: 'noext', content: long })).toEqual({
      kind: 'text',
      text: long,
      language: 'detected'
    })
    expect(seen.map((text) => text.length)).toEqual([50_000])
  })

  it('asks about no text for a side that holds none, and passes on what it holds', () => {
    seen.length = 0
    expect(adapter.comparableOf({})).toEqual({
      kind: 'text',
      text: undefined,
      language: 'detected'
    })
    expect(adapter.comparableOf({ name: 7, content: 7 })).toEqual({
      kind: 'text',
      text: 7,
      language: 'detected'
    })
    expect(seen).toEqual(['', ''])
  })

  it('reads two sides as the same where their content is', () => {
    expect(adapter.isSameContent({ content: 'a' }, { content: 'a' })).toBe(true)
    expect(adapter.isSameContent({ content: 'a' }, { content: 'b' })).toBe(false)
    expect(adapter.isSameContent(null, undefined)).toBe(true)
  })
})
