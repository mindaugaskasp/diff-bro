import { describe, expect, it } from 'vitest'
import { pairingCodes } from '../../../../../src/Modules/LAN/Infrastructure/Pairing/pairingCodes'

describe('pairingCodes.confirmCode', () => {
  it('confirms whatever is no code as one and the same code', () => {
    const none = pairingCodes.confirmCode('')
    expect(none).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}$/)
    expect(pairingCodes.confirmCode('not a code')).toBe(none)
    expect(pairingCodes.confirmCode('ABC234')).not.toBe(none)
  })
})
