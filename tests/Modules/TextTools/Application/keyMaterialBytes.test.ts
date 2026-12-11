import { describe, expect, it } from 'vitest'
import { envelopeOf } from '../../../../src/Modules/TextTools/Application/envelopeOf'
import { keyMaterialBytes } from '../../../../src/Modules/TextTools/Application/keyMaterialBytes'

const bytesOf = (text: string): number[] | null => {
  const bytes = keyMaterialBytes(text)
  return bytes && [...bytes]
}

describe('keyMaterialBytes', () => {
  it('reads hex of even length, in either case', () => {
    expect(bytesOf('00ff10')).toEqual([0, 255, 16])
    expect(bytesOf('  00FF10\n')).toEqual([0, 255, 16])
  })

  it('reads anything else as Base64, whitespace and all', () => {
    expect(bytesOf('AP8Q')).toEqual([0, 255, 16])
    expect(bytesOf('AP\n 8Q')).toEqual([0, 255, 16])
    expect(bytesOf('abc')).toEqual([105, 183])
  })

  it('reads nothing from nothing', () => {
    expect(bytesOf('')).toBeNull()
    expect(bytesOf('   ')).toBeNull()
    expect(bytesOf('!!!')).toBeNull()
  })
})

const blobOf = (json: unknown): string => Buffer.from(JSON.stringify(json)).toString('base64')

describe('envelopeOf', () => {
  const envelope = {
    format: 'diffbro-textcrypt/1',
    algo: 'aes-256-gcm',
    kdf: { N: 2 },
    salt: 'AA==',
    iv: 'AA==',
    ciphertext: '',
    tag: 'AA=='
  }

  it('reads an envelope and drops what does not belong to it', () => {
    expect(envelopeOf(blobOf({ ...envelope, extra: 1 }))).toEqual(envelope)
  })

  it('reads nothing from another format, another algorithm or a missing field', () => {
    expect(envelopeOf(blobOf({ ...envelope, format: 'diffbro-textcrypt/2' }))).toBeNull()
    expect(envelopeOf(blobOf({ ...envelope, algo: 'aes-256-cbc' }))).toBeNull()
    expect(envelopeOf(blobOf({ ...envelope, tag: undefined }))).toBeNull()
    expect(envelopeOf('not json')).toBeNull()
    expect(envelopeOf('')).toBeNull()
  })
})
