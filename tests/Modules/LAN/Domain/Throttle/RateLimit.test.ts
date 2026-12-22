import { describe, expect, it } from 'vitest'
import { RateLimit } from '../../../../../src/Modules/LAN/Domain/Throttle/RateLimit'

describe('RateLimit', () => {
  it('lets a few through per key in a window, and counts nothing it turned away', () => {
    const rate = new RateLimit(2, 100)
    expect(rate.isAllowed('a', 0)).toBe(true)
    expect(rate.isAllowed('a', 50)).toBe(true)
    expect(rate.isAllowed('a', 99)).toBe(false)
    expect(rate.isAllowed('b', 99)).toBe(true)
    expect(rate.isAllowed('a', 100)).toBe(true)
    expect(rate.isAllowed('a', 149)).toBe(false)
  })

  it('says a key has had its few without counting the asking', () => {
    const rate = new RateLimit(2, 100)
    expect(rate.isSpent('a', 0)).toBe(false)
    rate.isAllowed('a', 0)
    rate.isAllowed('a', 10)
    expect(rate.isSpent('a', 20)).toBe(true)
    expect(rate.isSpent('b', 20)).toBe(false)
    expect(rate.isSpent('a', 100)).toBe(false)
    expect(rate.isSpent('a', 110)).toBe(false)
    expect(rate.size()).toBe(0)
  })

  it('forgets a key once its window has passed', () => {
    const rate = new RateLimit(2, 100)
    rate.isAllowed('a', 0)
    rate.isAllowed('b', 60)
    expect(rate.size()).toBe(2)
    rate.isAllowed('c', 100)
    expect(rate.size()).toBe(2)
  })
})
