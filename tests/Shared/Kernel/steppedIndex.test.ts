import { describe, expect, it } from 'vitest'
import { steppedIndex } from '../../../src/Shared/Kernel/steppedIndex'

describe('steppedIndex', () => {
  it('moves one place either way', () => {
    expect(steppedIndex({ index: 1, delta: 1, total: 3 })).toBe(2)
    expect(steppedIndex({ index: 1, delta: -1, total: 3 })).toBe(0)
  })

  it('comes round from the last to the first, and from the first to the last', () => {
    expect(steppedIndex({ index: 2, delta: 1, total: 3 })).toBe(0)
    expect(steppedIndex({ index: 0, delta: -1, total: 3 })).toBe(2)
  })

  it('stays at the start of a list holding nothing', () => {
    expect(steppedIndex({ index: 0, delta: 1, total: 0 })).toBe(0)
  })
})
