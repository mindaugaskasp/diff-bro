import { describe, expect, it } from 'vitest'
import { fittingTagCount } from '../../../../../src/Modules/Snippets/Domain/Tag/fittingTagCount'
import type { TagRoom } from '../../../../../src/Modules/Snippets/Domain/Tag/TagRoom'

const room = (changes: Partial<TagRoom>): TagRoom => ({
  available: 100,
  start: 40,
  gap: 8,
  more: 14,
  widths: [20, 20],
  ...changes
})

describe('how many of a row’s tags fit whole', () => {
  it('is all of them where nothing was measured', () => {
    expect(fittingTagCount(room({ available: 0, widths: [500, 500] }), 0)).toBe(2)
  })

  it('is all of them when they fit, with no room kept for a count', () => {
    expect(fittingTagCount(room({ available: 88 }), 0)).toBe(2)
  })

  it('keeps room for the count when more tags follow the ones drawn', () => {
    expect(fittingTagCount(room({ available: 109 }), 2)).toBe(1)
    expect(fittingTagCount(room({ available: 110 }), 2)).toBe(2)
  })

  it('drops the tag that would be cut, and makes room for its count', () => {
    expect(fittingTagCount(room({ available: 87 }), 0)).toBe(1)
    expect(fittingTagCount(room({ available: 81 }), 0)).toBe(0)
  })

  it('is none when not even the count fits', () => {
    expect(fittingTagCount(room({ available: 45 }), 0)).toBe(0)
  })

  it('forgives half a pixel of rounding', () => {
    expect(fittingTagCount(room({ available: 87.6 }), 0)).toBe(2)
  })

  it('is none for a row without tags', () => {
    expect(fittingTagCount(room({ widths: [] }), 0)).toBe(0)
  })
})
