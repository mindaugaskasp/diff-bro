import { describe, expect, it } from 'vitest'
import type { Channel } from '../../../../src/Shared/Ipc/defineChannel'
import { decryptTextChannel } from '../../../../src/Modules/TextTools/Contract/DecryptTextChannel'
import { decryptTextRawChannel } from '../../../../src/Modules/TextTools/Contract/DecryptTextRawChannel'
import { encryptTextChannel } from '../../../../src/Modules/TextTools/Contract/EncryptTextChannel'
import { hashFileChannel } from '../../../../src/Modules/TextTools/Contract/HashFileChannel'
import { TEXT_LIMITS } from '../../../../src/Modules/TextTools/Contract/textLimits'

const isAccepted = (channel: Channel, request: unknown): boolean =>
  channel.request.safeParse(request).success

const isAnswer = (channel: Channel, answer: unknown): boolean =>
  channel.response.safeParse(answer).success

describe('the text encryption channels', () => {
  it('keep the wire names and methods the renderer already calls', () => {
    expect(
      [encryptTextChannel, decryptTextChannel, decryptTextRawChannel, hashFileChannel].map(
        (channel) => [channel.name, channel.method]
      )
    ).toEqual([
      ['crypto:encryptText', 'encryptText'],
      ['crypto:decryptText', 'decryptText'],
      ['crypto:decryptTextRaw', 'decryptTextRaw'],
      ['hash:file', 'hashFile']
    ])
  })

  it('cap every string a request carries', () => {
    const passphrase = 'x'.repeat(TEXT_LIMITS.passphrase)
    expect(isAccepted(encryptTextChannel, { plaintext: '', passphrase })).toBe(true)
    expect(isAccepted(encryptTextChannel, { plaintext: '', passphrase: `${passphrase}x` })).toBe(
      false
    )
    expect(
      isAccepted(encryptTextChannel, {
        plaintext: 'x'.repeat(TEXT_LIMITS.text + 1),
        passphrase: 'pw'
      })
    ).toBe(false)
    expect(
      isAccepted(decryptTextChannel, { blob: 'x'.repeat(TEXT_LIMITS.blob + 1), passphrase: 'pw' })
    ).toBe(false)
    const key = 'x'.repeat(TEXT_LIMITS.keyMaterial + 1)
    expect(isAccepted(decryptTextRawChannel, { ciphertext: '', key, iv: '' })).toBe(false)
    expect(isAccepted(decryptTextRawChannel, { ciphertext: '', key: '', iv: key })).toBe(false)
  })

  it('encrypt only with the authenticated algorithm, and only under a passphrase', () => {
    expect(isAccepted(encryptTextChannel, { plaintext: 'x', passphrase: 'pw' })).toBe(true)
    expect(
      isAccepted(encryptTextChannel, { plaintext: 'x', passphrase: 'pw', algorithm: 'aes-256-gcm' })
    ).toBe(true)
    expect(
      isAccepted(encryptTextChannel, { plaintext: 'x', passphrase: 'pw', algorithm: 'aes-256-cbc' })
    ).toBe(false)
    expect(isAccepted(encryptTextChannel, { plaintext: 'x', passphrase: '' })).toBe(false)
    expect(isAccepted(encryptTextChannel, { plaintext: 7, passphrase: 'pw' })).toBe(false)
  })

  it('decrypt under an empty passphrase, which then fails to authenticate', () => {
    expect(isAccepted(decryptTextChannel, { blob: 'x', passphrase: '' })).toBe(true)
    expect(isAccepted(decryptTextChannel, { blob: 'x' })).toBe(false)
  })

  it('answer a decrypt with a plaintext or one of their own codes', () => {
    expect(isAnswer(decryptTextChannel, { ok: true, value: { plaintext: '' } })).toBe(true)
    expect(isAnswer(decryptTextChannel, { ok: false, error: 'wrong-passphrase' })).toBe(true)
    expect(isAnswer(decryptTextChannel, { ok: false, error: 'bad-key' })).toBe(false)
    expect(isAnswer(decryptTextRawChannel, { ok: false, error: 'bad-key' })).toBe(true)
    expect(isAnswer(decryptTextRawChannel, { ok: false, error: 'invalid-blob' })).toBe(false)
  })

  it('answer a checksum with a file, with nothing for a cancel, or with a message', () => {
    const digests = { md5: 'a', sha1: 'b', sha256: 'c', sha512: 'd', crc32: 'e' }
    const file = { name: 'a.txt', size: 0, digests }
    expect(isAnswer(hashFileChannel, { ok: true, value: file })).toBe(true)
    expect(isAnswer(hashFileChannel, { ok: true, value: null })).toBe(true)
    expect(isAnswer(hashFileChannel, { ok: false, error: 'EACCES' })).toBe(true)
    expect(isAnswer(hashFileChannel, { ok: true, value: { ...file, size: -1 } })).toBe(false)
    expect(isAnswer(hashFileChannel, { ok: true, value: { name: 'a.txt', size: 0 } })).toBe(false)
  })
})
