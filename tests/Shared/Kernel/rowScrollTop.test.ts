import { describe, expect, it } from 'vitest'
import { rowScrollTop } from '../../../src/Shared/Kernel/rowScrollTop'

const BOX = { rowHeight: 20, scrollTop: 100, viewportHeight: 200 }

describe('rowScrollTop', () => {
  it('leaves the box where it is for a row already in sight', () => {
    expect(rowScrollTop({ ...BOX, index: 5 })).toBe(100)
    expect(rowScrollTop({ ...BOX, index: 14 })).toBe(100)
  })

  it('centres a row below the box, or above it', () => {
    expect(rowScrollTop({ ...BOX, index: 15 })).toBe(210)
    expect(rowScrollTop({ ...BOX, index: 100 })).toBe(1910)
    expect(rowScrollTop({ ...BOX, index: 4, scrollTop: 100 })).toBe(0)
    expect(rowScrollTop({ ...BOX, index: 20, scrollTop: 900 })).toBe(310)
  })

  it('counts a row under a header that sticks as out of sight', () => {
    expect(rowScrollTop({ ...BOX, index: 5, lead: 20 })).toBe(100)
    expect(rowScrollTop({ ...BOX, index: 4, lead: 20 })).toBe(10)
  })
})
