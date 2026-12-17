import { describe, expect, it } from 'vitest'
import { pickedRowColor } from '../../../../../src/Modules/Snippets/Domain/RowColor/pickedRowColor'

describe('the colour a row wears after a swatch is picked', () => {
  it('is the picked colour', () => {
    expect(pickedRowColor(undefined, 'rose')).toBe('rose')
    expect(pickedRowColor('teal', 'rose')).toBe('rose')
  })

  it('is none when the row’s own colour is picked again', () => {
    expect(pickedRowColor('teal', 'teal')).toBeNull()
  })

  it('is none from None, and from a name the palette does not hold', () => {
    expect(pickedRowColor('teal', 'none')).toBeNull()
    expect(pickedRowColor('teal', 'puce')).toBeNull()
  })
})
