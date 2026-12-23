import { describe, expect, it } from 'vitest'
import { parseMarkdown } from '../../../../../src/Modules/TextTools/Domain/Markup/parseMarkdown'
import { serializeMarkdown } from '../../../../../src/Modules/TextTools/Domain/Markup/serializeMarkdown'

describe('serializeMarkdown', () => {
  it('writes nothing for a half-formed run with no type', () => {
    const lines = [[{ text: 'lost' }, { type: 'text', text: 'kept' }]]
    expect(serializeMarkdown([{ type: 'paragraph', lines }])).toBe('kept')
  })

  it('numbers on past a bullet nested under the last item', () => {
    const source = '1. one\n2. two\n\n  - under two\n\n3. three'
    expect(serializeMarkdown(parseMarkdown(source))).toBe(source)
  })
})
