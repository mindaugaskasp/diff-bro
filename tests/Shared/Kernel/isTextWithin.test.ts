import { describe, expect, it } from 'vitest'
import { isTextWithin } from '../../../src/Shared/Kernel/isTextWithin'

describe('isTextWithin', () => {
  it('takes text up to the most it may be, and refuses a character more', () => {
    expect(isTextWithin('abcd', 4)).toBe(true)
    expect(isTextWithin('abcde', 4)).toBe(false)
  })

  it.each([[undefined], [null], [7], [{ length: 99 }]])(
    'leaves %j, which is no text, to whoever reads it',
    (given) => {
      expect(isTextWithin(given, 4)).toBe(true)
    }
  )
})
