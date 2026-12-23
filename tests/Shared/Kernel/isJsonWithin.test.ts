import { describe, expect, it } from 'vitest'
import { isJsonWithin } from '../../../src/Shared/Kernel/isJsonWithin'

describe('isJsonWithin', () => {
  it('measures what was given as the JSON it would be written as', () => {
    expect(isJsonWithin({ a: 'xy' }, 10)).toBe(true)
    expect(isJsonWithin({ a: 'xyz' }, 10)).toBe(false)
  })

  it('takes nothing at all as within any cap', () => {
    expect(isJsonWithin(undefined, 16)).toBe(true)
    expect(isJsonWithin(null, 16)).toBe(true)
  })

  it('refuses what cannot be written as JSON', () => {
    const looped: Record<string, unknown> = {}
    looped['self'] = looped
    expect(isJsonWithin(looped, 1024)).toBe(false)
    expect(isJsonWithin({ count: 10n }, 1024)).toBe(false)
  })
})
