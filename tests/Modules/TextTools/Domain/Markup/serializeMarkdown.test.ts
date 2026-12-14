import { describe, expect, it } from 'vitest'
import { serializeMarkdown } from '../../../../../src/Modules/TextTools/Domain/Markup/serializeMarkdown'

describe('serializeMarkdown', () => {
  it('writes nothing for a half-formed run with no type', () => {
    const lines = [[{ text: 'lost' }, { type: 'text', text: 'kept' }]]
    expect(serializeMarkdown([{ type: 'paragraph', lines }])).toBe('kept')
  })
})
