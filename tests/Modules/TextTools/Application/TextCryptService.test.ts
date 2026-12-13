import { describe, expect, it } from 'vitest'
import { TextCryptService } from '../../../../src/Modules/TextTools/Application/TextCryptService'
import { TextCryptError } from '../../../../src/Modules/TextTools/Domain/TextCrypt/TextCryptError'
import { FakeCipher } from '../FakeCipher'
import { FAKE_COST, FakeKeyDeriver } from '../FakeKeyDeriver'

interface Harness {
  readonly service: TextCryptService
  readonly keys: FakeKeyDeriver
  readonly cipher: FakeCipher
}

function harness(): Harness {
  const keys = new FakeKeyDeriver()
  const cipher = new FakeCipher()
  return { service: new TextCryptService(keys, cipher), keys, cipher }
}

const base64 = (text: string): string => Buffer.from(text).toString('base64')
const blobOf = (envelope: unknown): string => base64(JSON.stringify(envelope))

function envelopeOf(blob: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(Buffer.from(blob, 'base64').toString('utf8'))
  if (typeof parsed !== 'object' || parsed === null) throw new Error('not an envelope')
  return Object.fromEntries(Object.entries(parsed))
}

async function codeOf(attempt: () => unknown): Promise<string> {
  try {
    await attempt()
    return 'no refusal'
  } catch (fault) {
    return fault instanceof TextCryptError ? fault.code : `not a TextCryptError: ${String(fault)}`
  }
}

const KEY = '00'.repeat(32)
const IV_HEX = '00'.repeat(16)
const BLOCK = '00'.repeat(16)

describe('TextCryptService', () => {
  it('writes an envelope at the pinned cost, under a fresh salt', async () => {
    const { service, keys } = harness()
    const envelope = envelopeOf(await service.encrypt('secret', 'pw'))
    expect(Object.keys(envelope)).toEqual([
      'format',
      'algo',
      'kdf',
      'salt',
      'iv',
      'ciphertext',
      'tag'
    ])
    expect(envelope).toEqual({
      format: 'diffbro-textcrypt/1',
      algo: 'aes-256-gcm',
      kdf: FAKE_COST,
      salt: 'AQID',
      iv: 'CQ==',
      ciphertext: base64('secret'),
      tag: base64('pw|1.2.3|2')
    })
    expect(keys.derived).toEqual(['pw|1.2.3|2'])
  })

  it('opens what it wrote, deriving at the cost the envelope records', async () => {
    const { service, keys } = harness()
    const blob = await service.encrypt('secret', 'pw')
    await expect(service.decrypt(blob, 'pw')).resolves.toBe('secret')
    expect(keys.derived).toEqual(['pw|1.2.3|2', 'pw|1.2.3|2'])
  })

  it('refuses a wrong passphrase as a failure to authenticate', async () => {
    const { service } = harness()
    const blob = await service.encrypt('secret', 'pw')
    expect(await codeOf(() => service.decrypt(blob, 'other'))).toBe('wrong-passphrase')
  })

  it('refuses what is not an envelope without deriving anything', async () => {
    const { service, keys } = harness()
    expect(await codeOf(() => service.decrypt('not a blob', 'pw'))).toBe('invalid-blob')
    expect(await codeOf(() => service.decrypt(blobOf({ format: 'other' }), 'pw'))).toBe(
      'invalid-blob'
    )
    expect(keys.derived).toEqual([])
  })

  it('refuses a cost the key deriver refuses, without deriving anything', async () => {
    const { service, keys } = harness()
    const envelope = envelopeOf(await service.encrypt('secret', 'pw'))
    keys.derived.length = 0
    const costly = blobOf({ ...envelope, kdf: { N: 2 ** 30, r: 1, p: 1 } })
    expect(await codeOf(() => service.decrypt(costly, 'pw'))).toBe('invalid-blob')
    expect(keys.derived).toEqual([])
  })

  it('hands a raw key, iv and ciphertext to the cipher as bytes', () => {
    const { service, cipher } = harness()
    expect(service.decryptRaw({ key: KEY, iv: IV_HEX, ciphertext: BLOCK + BLOCK })).toBe(
      'opened 32 bytes'
    )
    expect(cipher.opened).toHaveLength(1)
    expect(cipher.opened[0]?.key).toHaveLength(32)
    expect(cipher.opened[0]?.iv).toHaveLength(16)
  })

  it('checks the key, then the iv, then the ciphertext, before the cipher sees any', async () => {
    const { service, cipher } = harness()
    expect(await codeOf(() => service.decryptRaw({ key: 'ab', iv: 'ab', ciphertext: 'ab' }))).toBe(
      'bad-key'
    )
    expect(await codeOf(() => service.decryptRaw({ key: KEY, iv: 'ab', ciphertext: 'ab' }))).toBe(
      'bad-iv'
    )
    expect(await codeOf(() => service.decryptRaw({ key: KEY, iv: IV_HEX, ciphertext: 'ab' }))).toBe(
      'bad-ciphertext'
    )
    expect(await codeOf(() => service.decryptRaw({ key: KEY, iv: IV_HEX, ciphertext: '' }))).toBe(
      'bad-ciphertext'
    )
    expect(cipher.opened).toEqual([])
  })

  it('reports a cipher that throws as a failed decrypt', async () => {
    const { service } = harness()
    const refused = { key: `ff${'00'.repeat(31)}`, iv: IV_HEX, ciphertext: BLOCK }
    expect(await codeOf(() => service.decryptRaw(refused))).toBe('decrypt-failed')
  })
})
