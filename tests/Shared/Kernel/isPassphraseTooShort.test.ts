import { describe, expect, it } from 'vitest'
import { isPassphraseTooShort } from '../../../src/Shared/Kernel/isPassphraseTooShort'
import { MIN_PASSPHRASE_LENGTH } from '../../../src/Shared/Kernel/minPassphraseLength'

describe('isPassphraseTooShort', () => {
  it('asks for eight characters, and treats nothing as too short', () => {
    expect(MIN_PASSPHRASE_LENGTH).toBe(8)
    expect(isPassphraseTooShort('1234567')).toBe(true)
    expect(isPassphraseTooShort('12345678')).toBe(false)
    expect(isPassphraseTooShort('')).toBe(true)
    expect(isPassphraseTooShort(null)).toBe(true)
    expect(isPassphraseTooShort(undefined)).toBe(true)
  })
})
