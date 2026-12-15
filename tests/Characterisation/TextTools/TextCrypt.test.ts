import { describe, expect, it } from 'vitest'
import { decryptText, decryptTextRaw, encryptText } from './mainSubject'

// Written by the release this conversion started from, at the pinned cost.
const RELEASE_BLOB =
  'eyJmb3JtYXQiOiJkaWZmYnJvLXRleHRjcnlwdC8xIiwiYWxnbyI6ImFlcy0yNTYtZ2NtIiwia2RmIjp7Ik4iOjEzMTA3MiwiciI6OCwicCI6MX0sInNhbHQiOiIvcTBNU0pxL3AzbUhweG1yUE5oR2ZBPT0iLCJpdiI6IlV0a0dyZHBVbUx2MVI2clIiLCJjaXBoZXJ0ZXh0IjoiTStGRDV3cGQyWHN3WU1HNk9HMDlQOHN3b0dNRWdZYVcwSnJtV1dGdGZ0SEZuQzgwMFZZPSIsInRhZyI6IlBsQkJWajRtVVFkNnhRNUsyVWpEYmc9PSJ9'
const RELEASE_PASSPHRASE = 'correct horse battery staple'
const RELEASE_PLAINTEXT = 'The quick brown fox — 日本語 🎉'

// The same format at a lower cost, as an earlier writer would have recorded it.
// Passphrase "pw", plaintext "low cost". Cheap to open, so the tamper cases use it.
const LOW_COST_BLOB =
  'eyJmb3JtYXQiOiJkaWZmYnJvLXRleHRjcnlwdC8xIiwiYWxnbyI6ImFlcy0yNTYtZ2NtIiwia2RmIjp7Ik4iOjE2Mzg0LCJyIjo4LCJwIjoxfSwic2FsdCI6IkFBRUNBd1FGQmdjSUNRb0xEQTBPRHc9PSIsIml2IjoiRUJFU0V4UVZGaGNZR1JvYiIsImNpcGhlcnRleHQiOiJkRXpaazRkOGhVdz0iLCJ0YWciOiIwNmZhclk2V0liTVR4d3VTWGZkTUdBPT0ifQ=='

const INVALID = { ok: false, code: 'invalid-blob' }
const WRONG = { ok: false, code: 'wrong-passphrase' }

type Envelope = Record<string, unknown>

function envelopeOf(blob: string): Envelope {
  const parsed: unknown = JSON.parse(Buffer.from(blob, 'base64').toString('utf8'))
  if (typeof parsed !== 'object' || parsed === null) throw new Error('not an envelope')
  return Object.fromEntries(Object.entries(parsed))
}

const blobOf = (envelope: unknown): string =>
  Buffer.from(JSON.stringify(envelope)).toString('base64')

const lowCostWith = (changes: Envelope): string =>
  blobOf({ ...envelopeOf(LOW_COST_BLOB), ...changes })

function lowCostWithout(field: string): string {
  const envelope = envelopeOf(LOW_COST_BLOB)
  Reflect.deleteProperty(envelope, field)
  return blobOf(envelope)
}

const openLowCost = (blob: string): ReturnType<typeof decryptText> =>
  decryptText({ blob, passphrase: 'pw' })

const bytesIn = (base64: unknown): number => Buffer.from(String(base64), 'base64').length

describe('refusing to encrypt', () => {
  it.each([
    ['no request at all', undefined],
    ['a plaintext that is not text', { plaintext: 42, passphrase: 'pw' }],
    ['a passphrase that is not text', { plaintext: 'secret', passphrase: 42 }],
    ['a missing passphrase', { plaintext: 'secret' }],
    ['an empty passphrase', { plaintext: 'secret', passphrase: '' }]
  ])('refuses %s', async (_case, request) => {
    expect(await encryptText(request)).toMatchObject({ ok: false })
  })

  it.each(['des-ecb', 'aes-256-cbc', 'aes-128-gcm', ''])(
    'refuses the algorithm %j',
    async (algorithm) => {
      expect(await encryptText({ plaintext: 'x', passphrase: 'pw', algorithm })).toMatchObject({
        ok: false
      })
    }
  )
})

describe('refusing to decrypt', () => {
  it.each([
    ['no request at all', undefined],
    ['a blob that is not text', { blob: 42, passphrase: 'pw' }],
    ['a passphrase that is not text', { blob: LOW_COST_BLOB, passphrase: 42 }]
  ])('refuses %s', async (_case, request) => {
    expect(await decryptText(request)).toMatchObject({ ok: false })
  })

  it.each([
    ['plain words', 'not a blob at all'],
    ['nothing', ''],
    ['Base64 that is not JSON', Buffer.from('plain').toString('base64')],
    ['JSON that is not an envelope', blobOf([1, 2, 3])],
    ['a JSON null', blobOf(null)],
    ['another format', lowCostWith({ format: 'diffbro-textcrypt/2' })],
    ['no format', lowCostWithout('format')],
    ['the unauthenticated algorithm', lowCostWith({ algo: 'aes-256-cbc' })],
    ['no algorithm', lowCostWithout('algo')],
    ['no salt', lowCostWithout('salt')],
    ['no iv', lowCostWithout('iv')],
    ['no ciphertext', lowCostWithout('ciphertext')],
    ['no tag', lowCostWithout('tag')],
    ['a salt that is not text', lowCostWith({ salt: 7 })],
    ['a tag that is not text', lowCostWith({ tag: null })]
  ])('calls %s not a valid blob', async (_case, blob) => {
    expect(await openLowCost(blob)).toEqual(INVALID)
  })

  it.each([
    ['none', undefined],
    ['one that is not an object', 'scrypt'],
    ['a cost that is not a power of two', { N: 1000, r: 8, p: 1 }],
    ['a cost of one', { N: 1, r: 8, p: 1 }],
    ['a cost past the ceiling', { N: 2 ** 21, r: 8, p: 1 }],
    ['a fractional cost', { N: 2.5, r: 8, p: 1 }],
    ['a cost that is text', { N: '16384', r: 8, p: 1 }],
    ['a block size of zero', { N: 2 ** 14, r: 0, p: 1 }],
    ['a block size past the ceiling', { N: 2 ** 14, r: 17, p: 1 }],
    ['no parallelism', { N: 2 ** 14, r: 8, p: 0 }],
    ['parallelism past the ceiling', { N: 2 ** 14, r: 8, p: 5 }],
    ['more working memory than the cap', { N: 2 ** 20, r: 16, p: 1 }]
  ])('refuses key-derivation parameters with %s, before deriving anything', async (_case, kdf) => {
    expect(await openLowCost(lowCostWith({ kdf }))).toEqual(INVALID)
  })

  it('does not tell a wrong passphrase from damage', async () => {
    expect(await decryptText({ blob: LOW_COST_BLOB, passphrase: 'PW' })).toEqual(WRONG)
    expect(await decryptText({ blob: LOW_COST_BLOB, passphrase: '' })).toEqual(WRONG)
  })

  it.each([
    ['ciphertext', 'eEzZk4d8hUw='],
    ['ciphertext', ''],
    ['tag', '06farY6WIbMTxwuSXfdMGQ=='],
    ['tag', ''],
    ['tag', 'AAAA'],
    ['iv', 'EBESExQVFhcYGRoc'],
    ['iv', ''],
    ['salt', 'AAECAwQFBgcICQoLDA0OEA==']
  ])('refuses a blob whose %s was changed to %j', async (field, changed) => {
    expect(await openLowCost(lowCostWith({ [field]: changed }))).toEqual(WRONG)
  })

  it('refuses a blob whose recorded cost was changed', async () => {
    expect(await openLowCost(lowCostWith({ kdf: { N: 2 ** 13, r: 8, p: 1 } }))).toEqual(WRONG)
  })
})

describe('encrypting and decrypting text', () => {
  it('opens a blob the release wrote', async () => {
    expect(await decryptText({ blob: RELEASE_BLOB, passphrase: RELEASE_PASSPHRASE })).toEqual({
      ok: true,
      text: RELEASE_PLAINTEXT
    })
  })

  it('opens a blob at the cost its envelope records', async () => {
    expect(await openLowCost(LOW_COST_BLOB)).toEqual({ ok: true, text: 'low cost' })
  })

  it('ignores a field the envelope does not have', async () => {
    expect(await openLowCost(lowCostWith({ note: 'extra' }))).toEqual({
      ok: true,
      text: 'low cost'
    })
  })

  it('writes a self-describing envelope at the pinned cost', async () => {
    const sealed = await encryptText({ plaintext: 'secret', passphrase: 'pw' })
    if (!sealed.ok) throw new Error(sealed.code)
    const envelope = envelopeOf(sealed.text)
    expect(Object.keys(envelope)).toEqual([
      'format',
      'algo',
      'kdf',
      'salt',
      'iv',
      'ciphertext',
      'tag'
    ])
    expect(envelope).toMatchObject({
      format: 'diffbro-textcrypt/1',
      algo: 'aes-256-gcm',
      kdf: { N: 2 ** 17, r: 8, p: 1 }
    })
    expect(bytesIn(envelope['salt'])).toBe(16)
    expect(bytesIn(envelope['iv'])).toBe(12)
    expect(bytesIn(envelope['tag'])).toBe(16)
    expect(bytesIn(envelope['ciphertext'])).toBe(6)
    expect(sealed.text).toMatch(/^[A-Za-z0-9+/]+=*$/)
  })

  it('round-trips unicode, under the algorithm named or not', async () => {
    const plaintext = '日本語 — emoji 🎉\nsecond line'
    const sealed = await encryptText({
      plaintext,
      passphrase: 'pass phrase',
      algorithm: 'aes-256-gcm'
    })
    if (!sealed.ok) throw new Error(sealed.code)
    expect(await decryptText({ blob: sealed.text, passphrase: 'pass phrase' })).toEqual({
      ok: true,
      text: plaintext
    })
    expect(await decryptText({ blob: sealed.text, passphrase: 'pass phrase ' })).toEqual(WRONG)
  })

  it('never writes the same blob twice, and can seal nothing at all', async () => {
    const first = await encryptText({ plaintext: '', passphrase: 'pw' })
    const second = await encryptText({ plaintext: '', passphrase: 'pw' })
    if (!first.ok || !second.ok) throw new Error('refused')
    const [one, two] = [envelopeOf(first.text), envelopeOf(second.text)]
    expect(one['salt']).not.toBe(two['salt'])
    expect(one['iv']).not.toBe(two['iv'])
    expect(one['ciphertext']).toBe('')
    expect(await decryptText({ blob: first.text, passphrase: 'pw' })).toEqual({
      ok: true,
      text: ''
    })
  })
})

// AES-256-CBC with PKCS#7 padding, as openssl writes it.
const KEY_HEX = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f'
const KEY_BASE64 = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8='
const IV_HEX = '0f0e0d0c0b0a09080706050403020100'
const IV_BASE64 = 'Dw4NDAsKCQgHBgUEAwIBAA=='
const CIPHERTEXT_HEX = '4e541edef5cd1d0d201d18f076c562b942f2a299e54afc5e5f00a4246f7035ee'
const CIPHERTEXT_BASE64 = 'TlQe3vXNHQ0gHRjwdsViuULyopnlSvxeXwCkJG9wNe4='
const RAW_PLAINTEXT = 'attack at dawn — ok'

const raw = (changes: Record<string, unknown> = {}): Record<string, unknown> => ({
  ciphertext: CIPHERTEXT_HEX,
  key: KEY_HEX,
  iv: IV_HEX,
  ...changes
})

describe('decrypting with a raw key', () => {
  it.each([
    ['no request at all', undefined],
    ['a missing key', { ciphertext: CIPHERTEXT_HEX, iv: IV_HEX }],
    ['a missing iv', { ciphertext: CIPHERTEXT_HEX, key: KEY_HEX }],
    ['a missing ciphertext', { key: KEY_HEX, iv: IV_HEX }],
    ['a key that is not text', raw({ key: 42 })]
  ])('refuses %s', async (_case, request) => {
    expect(await decryptTextRaw(request)).toMatchObject({ ok: false })
  })

  it.each([
    ['31 bytes of hex', KEY_HEX.slice(2)],
    ['33 bytes of hex', `${KEY_HEX}00`],
    ['16 bytes of Base64', IV_BASE64],
    ['nothing', ''],
    ['only spaces', '   '],
    ['what is neither hex nor Base64', '!!!']
  ])('refuses a key of %s', async (_case, key) => {
    expect(await decryptTextRaw(raw({ key }))).toEqual({ ok: false, code: 'bad-key' })
  })

  it.each([
    ['15 bytes', IV_HEX.slice(2)],
    ['32 bytes', KEY_HEX],
    ['nothing', '']
  ])('refuses an iv of %s', async (_case, shortIv) => {
    expect(await decryptTextRaw(raw({ iv: shortIv }))).toEqual({ ok: false, code: 'bad-iv' })
  })

  it.each([
    ['part of a block', CIPHERTEXT_HEX.slice(2)],
    ['nothing', ''],
    ['what decodes to nothing', '!!!']
  ])('refuses a ciphertext of %s', async (_case, ciphertext) => {
    expect(await decryptTextRaw(raw({ ciphertext }))).toEqual({ ok: false, code: 'bad-ciphertext' })
  })

  it('checks the key first, then the iv, then the ciphertext', async () => {
    expect(await decryptTextRaw({ key: '', iv: '', ciphertext: '' })).toEqual({
      ok: false,
      code: 'bad-key'
    })
    expect(await decryptTextRaw({ key: KEY_HEX, iv: '', ciphertext: '' })).toEqual({
      ok: false,
      code: 'bad-iv'
    })
  })

  it('fails on a wrong key, a wrong iv or damaged blocks', async () => {
    const failed = { ok: false, code: 'decrypt-failed' }
    expect(await decryptTextRaw(raw({ key: KEY_HEX.replace('00', 'ff') }))).toEqual(failed)
    expect(await decryptTextRaw(raw({ ciphertext: CIPHERTEXT_HEX.slice(0, 32) }))).toEqual(failed)
    expect(
      await decryptTextRaw(raw({ ciphertext: `${CIPHERTEXT_HEX}${'00'.repeat(16)}` }))
    ).toEqual(failed)
  })

  it('decrypts what openssl wrote, from hex', async () => {
    expect(await decryptTextRaw(raw())).toEqual({ ok: true, text: RAW_PLAINTEXT })
    expect(
      await decryptTextRaw(
        raw({ key: KEY_HEX.toUpperCase(), iv: `  ${IV_HEX}\n`, ciphertext: CIPHERTEXT_HEX })
      )
    ).toEqual({ ok: true, text: RAW_PLAINTEXT })
  })

  it('decrypts from Base64, with whitespace anywhere in it', async () => {
    const wrapped = `${CIPHERTEXT_BASE64.slice(0, 20)}\n ${CIPHERTEXT_BASE64.slice(20)}`
    expect(await decryptTextRaw({ key: KEY_BASE64, iv: IV_BASE64, ciphertext: wrapped })).toEqual({
      ok: true,
      text: RAW_PLAINTEXT
    })
  })

  it('reads hex digits of odd length as Base64', async () => {
    const outcome = await decryptTextRaw(raw({ key: 'a'.repeat(43) }))
    expect(outcome).toEqual({ ok: false, code: 'decrypt-failed' })
    expect(await decryptTextRaw(raw({ key: 'a'.repeat(63) }))).toEqual({
      ok: false,
      code: 'bad-key'
    })
  })

  it('does not garble text for a wrong iv on a later block, as CBC cannot tell', async () => {
    const wrongIv = await decryptTextRaw(raw({ iv: IV_HEX.replace('0f', '0e') }))
    expect(wrongIv.ok).toBe(true)
    expect(wrongIv).not.toEqual({ ok: true, text: RAW_PLAINTEXT })
  })
})
