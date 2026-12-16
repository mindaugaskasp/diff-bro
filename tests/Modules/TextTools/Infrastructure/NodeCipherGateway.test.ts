import { describe, expect, it } from 'vitest'
import { NodeCipherGateway } from '../../../../src/Modules/TextTools/Infrastructure/NodeCipherGateway'

const cipher = new NodeCipherGateway()
const key = Uint8Array.from({ length: 32 }, (_unused, index) => index)
const hex = (text: string): Uint8Array => Buffer.from(text, 'hex')

const flipFirstBit = (bytes: Uint8Array): Uint8Array =>
  Uint8Array.from(bytes, (byte, index) => (index === 0 ? byte ^ 1 : byte))

describe('NodeCipherGateway', () => {
  it('makes a fresh sixteen-byte salt each time', () => {
    expect(cipher.freshSalt()).toHaveLength(16)
    expect(Buffer.from(cipher.freshSalt()).equals(Buffer.from(cipher.freshSalt()))).toBe(false)
  })

  it('seals under a fresh twelve-byte iv with a sixteen-byte tag', () => {
    const first = cipher.seal(key, 'secret')
    const second = cipher.seal(key, 'secret')
    expect(first.iv).toHaveLength(12)
    expect(first.tag).toHaveLength(16)
    expect(first.ciphertext).toHaveLength(6)
    expect(Buffer.from(first.iv).equals(Buffer.from(second.iv))).toBe(false)
  })

  it('opens what it sealed, unicode included', () => {
    expect(cipher.open(key, cipher.seal(key, '日本語 🎉'))).toBe('日本語 🎉')
    expect(cipher.open(key, cipher.seal(key, ''))).toBe('')
  })

  it('refuses a tag cut short, though GCM would check the bytes it has', () => {
    const sealed = cipher.seal(key, 'secret')
    expect(() => cipher.open(key, { ...sealed, tag: sealed.tag.subarray(0, 4) })).toThrow()
  })

  it('refuses a tag, a ciphertext or a key that is not the one sealed with', () => {
    const sealed = cipher.seal(key, 'secret')
    expect(() => cipher.open(key, { ...sealed, tag: flipFirstBit(sealed.tag) })).toThrow()
    expect(() =>
      cipher.open(key, { ...sealed, ciphertext: flipFirstBit(sealed.ciphertext) })
    ).toThrow()
    expect(() => cipher.open(flipFirstBit(key), sealed)).toThrow()
    expect(() => cipher.open(key, { ...sealed, tag: sealed.tag.subarray(0, 3) })).toThrow()
  })

  it('opens AES-256-CBC as openssl writes it, and throws on a wrong key', () => {
    const input = {
      key,
      iv: hex('0f0e0d0c0b0a09080706050403020100'),
      ciphertext: hex('4e541edef5cd1d0d201d18f076c562b942f2a299e54afc5e5f00a4246f7035ee')
    }
    expect(cipher.openUnauthenticated(input)).toBe('attack at dawn — ok')
    expect(() => cipher.openUnauthenticated({ ...input, key: hex('ff'.repeat(32)) })).toThrow()
  })
})
