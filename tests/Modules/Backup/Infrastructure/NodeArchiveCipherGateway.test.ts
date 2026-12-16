import { describe, expect, it } from 'vitest'
import { NodeArchiveCipherGateway } from '../../../../src/Modules/Backup/Infrastructure/NodeArchiveCipherGateway'

const KEY = Buffer.alloc(32, 7)
const cipher = new NodeArchiveCipherGateway()

describe('NodeArchiveCipherGateway', () => {
  it('refuses the wrong key and any byte changed after sealing', () => {
    const sealed = cipher.seal(KEY, Buffer.from('plaintext'))
    expect(() => cipher.open(Buffer.alloc(32, 8), sealed)).toThrow()
    for (const part of ['iv', 'tag', 'ciphertext'] as const) {
      const changed = Buffer.from(sealed[part])
      changed.writeUInt8(changed.readUInt8(0) ^ 1, 0)
      expect(() => cipher.open(KEY, { ...sealed, [part]: changed })).toThrow()
    }
  })

  it('refuses a tag cut short, though GCM would check the bytes it has', () => {
    const sealed = cipher.seal(KEY, Buffer.from('plaintext'))
    expect(() => cipher.open(KEY, { ...sealed, tag: sealed.tag.subarray(0, 4) })).toThrow()
  })

  it('opens what it sealed, under a fresh nonce and salt each time', () => {
    const first = cipher.seal(KEY, Buffer.from('plaintext'))
    const second = cipher.seal(KEY, Buffer.from('plaintext'))
    expect(Buffer.from(cipher.open(KEY, first)).toString('utf8')).toBe('plaintext')
    expect(first.iv).toHaveLength(12)
    expect(first.tag).toHaveLength(16)
    expect(Buffer.from(first.iv).equals(Buffer.from(second.iv))).toBe(false)
    expect(Buffer.from(first.ciphertext).toString('utf8')).not.toContain('plaintext')
    expect(cipher.freshSalt()).toHaveLength(16)
    expect(Buffer.from(cipher.freshSalt()).equals(Buffer.from(cipher.freshSalt()))).toBe(false)
  })
})
