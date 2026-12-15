import { describe, expect, it } from 'vitest'
import { revokerOf } from '../../../../../src/Modules/LAN/Infrastructure/FrameCrypto/revokerOf'
import { ANA, NOW, SELF, newKeys } from '../../fakes'

const ana = newKeys()
const known = {
  trusted: [{ fingerprint: ANA, label: 'Ana', sign: ana.sign, addedAt: 1 }],
  ownFp: SELF,
  now: NOW
}

describe('revokerOf', () => {
  it.each([
    ['nothing', null],
    ['text', 'stop'],
    ['a number', 7]
  ])('finds no one behind %s', (_name, notice) => {
    expect(revokerOf(notice, known)).toBeNull()
  })
})
