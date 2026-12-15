import { describe, expect, it } from 'vitest'
import { faultMessage } from '../../../src/Shared/Kernel/faultMessage'

describe('faultMessage', () => {
  it('reads an Error by its message alone', () => {
    expect(faultMessage(new RangeError('too far'))).toBe('too far')
  })

  it('writes anything else thrown as its text', () => {
    expect(faultMessage('plain words')).toBe('plain words')
    expect(faultMessage(404)).toBe('404')
  })
})
