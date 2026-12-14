import { describe, expect, it } from 'vitest'
import { serializeJira } from '../../../../../src/Modules/TextTools/Domain/Markup/serializeJira'

describe('serializeJira', () => {
  it('writes nothing for a half-formed run with no type', () => {
    const lines = [[{ text: 'lost' }, { type: 'text', text: 'kept' }]]
    expect(serializeJira([{ type: 'paragraph', lines }])).toBe('kept')
  })
})
