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

  it('forgets a key once its window has passed', () => {
    const rate = new RateLimit(2, 100)
    rate.isAllowed('a', 0)
    rate.isAllowed('b', 60)
    expect(rate.size()).toBe(2)
    rate.isAllowed('c', 100)
    expect(rate.size()).toBe(2)
  })
})
