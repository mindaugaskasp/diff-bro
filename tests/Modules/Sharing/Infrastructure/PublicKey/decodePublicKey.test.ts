import { describe, expect, it } from 'vitest'
import { decodePublicKey } from '../../../../../src/Modules/Sharing/Infrastructure/PublicKey/decodePublicKey'
import { KEY_ENVELOPE_PREFIX } from '../../../../../src/Modules/Sharing/Infrastructure/PublicKey/keyEnvelopePrefix'

const envelopeOf = (json: string): string =>
  `${KEY_ENVELOPE_PREFIX}${Buffer.from(json).toString('base64')}`

describe('decodePublicKey', () => {
  it('reads the fields of an envelope, around any whitespace', () => {
    expect(decodePublicKey(`  ${envelopeOf('{"format":"k","label":"Ana"}')}\n`)).toEqual({
      format: 'k',
      label: 'Ana'
    })
  })

  it('refuses text without the envelope prefix', () => {
    expect(() => decodePublicKey('{"format":"k"}')).toThrow('not a key envelope')
  })

  it('refuses an envelope whose JSON is not an object', () => {
    expect(() => decodePublicKey(envelopeOf('42'))).toThrow('not a key envelope')
    expect(() => decodePublicKey(envelopeOf('null'))).toThrow('not a key envelope')
  })
})
