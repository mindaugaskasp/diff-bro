import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { type Box, diffBinding, openText, sealText, snippetBinding } from './cryptSubject'

const KEY = randomBytes(32)
const BOUND = 'id-1|1000|2000|'
const TAG_BYTES = 16
const NONCE_BYTES = 12

const bytesOf = (text: string): Buffer => Buffer.from(text, 'base64')

function withFlippedByte(box: Box, field: keyof Box, index: number): Box {
  const bytes = bytesOf(box[field])
  const position = index < 0 ? bytes.length + index : index
  bytes[position] = (bytes[position] ?? 0) ^ 0x01
  return { ...box, [field]: bytes.toString('base64') }
}

describe('a box that must not open', () => {
  const sealed = sealText(KEY, 'payload', BOUND)

  it('is closed to another key', () => {
    expect(openText(randomBytes(32), sealed, BOUND)).toBeNull()
  })

  it('is closed to a key of the wrong length', () => {
    expect(openText(randomBytes(16), sealed, BOUND)).toBeNull()
    expect(openText(new Uint8Array(0), sealed, BOUND)).toBeNull()
  })

  it.each([
    ['a later expiry', 'id-1|1000|999999|'],
    ['another id', 'id-2|1000|2000|'],
    ['a sender added', 'id-1|1000|2000|ana'],
    ['nothing', ''],
    ['a longer text', `${BOUND} `]
  ])('is closed when it is bound to %s', (_what, bound) => {
    expect(openText(KEY, sealed, bound)).toBeNull()
  })

  it.each([
    ['the first ciphertext byte', 'ciphertext', 0],
    ['the last ciphertext byte', 'ciphertext', -TAG_BYTES - 1],
    ['the first tag byte', 'ciphertext', -TAG_BYTES],
    ['the last tag byte', 'ciphertext', -1],
    ['the first nonce byte', 'nonce', 0],
    ['the last nonce byte', 'nonce', -1]
  ] as const)('is closed when one bit of %s is flipped', (_what, field, index) => {
    expect(openText(KEY, withFlippedByte(sealed, field, index), BOUND)).toBeNull()
  })

  it('is closed when it is cut short, down to nothing', () => {
    const bytes = bytesOf(sealed.ciphertext)
    for (const length of [bytes.length - 1, TAG_BYTES, TAG_BYTES - 1, 1, 0]) {
      const ciphertext = bytes.subarray(0, length).toString('base64')
      expect(openText(KEY, { ...sealed, ciphertext }, BOUND)).toBeNull()
    }
  })

  it('is closed when bytes are added to it', () => {
    const ciphertext = Buffer.concat([bytesOf(sealed.ciphertext), Buffer.from([0])]).toString(
      'base64'
    )
    expect(openText(KEY, { ...sealed, ciphertext }, BOUND)).toBeNull()
  })

  it('is closed when its nonce is missing, empty or another box’s', () => {
    const other = sealText(KEY, 'payload', BOUND)
    expect(openText(KEY, { ciphertext: sealed.ciphertext }, BOUND)).toBeNull()
    expect(openText(KEY, { ...sealed, nonce: '' }, BOUND)).toBeNull()
    expect(openText(KEY, { ...sealed, nonce: other.nonce }, BOUND)).toBeNull()
  })

  it('is closed when its ciphertext is missing or is not text', () => {
    expect(openText(KEY, { nonce: sealed.nonce }, BOUND)).toBeNull()
    expect(openText(KEY, { nonce: sealed.nonce, ciphertext: 7 }, BOUND)).toBeNull()
    expect(openText(KEY, {}, BOUND)).toBeNull()
  })
})

describe('sealing and opening', () => {
  it('gives back the text under the same key and bound text', () => {
    const sealed = sealText(KEY, '{"hello":"bro"}', BOUND)
    expect(openText(KEY, sealed, BOUND)).toBe('{"hello":"bro"}')
  })

  it.each([
    ['nothing', ''],
    ['text outside ASCII', 'žalia žolė — 緑 🌿'],
    ['a long text', 'x'.repeat(200_000)]
  ])('gives back %s', (_what, plaintext) => {
    expect(openText(KEY, sealText(KEY, plaintext, BOUND), BOUND)).toBe(plaintext)
  })

  it('keeps a twelve-byte nonce, and the ciphertext with a sixteen-byte tag after it', () => {
    const sealed = sealText(KEY, 'žalia', BOUND)
    expect(Object.keys(sealed).toSorted()).toEqual(['ciphertext', 'nonce'])
    expect(bytesOf(sealed.nonce)).toHaveLength(NONCE_BYTES)
    expect(bytesOf(sealed.ciphertext)).toHaveLength(Buffer.byteLength('žalia') + TAG_BYTES)
  })

  it('never seals the same text to the same box twice', () => {
    const first = sealText(KEY, 'same', BOUND)
    const second = sealText(KEY, 'same', BOUND)
    expect(first.nonce).not.toBe(second.nonce)
    expect(first.ciphertext).not.toBe(second.ciphertext)
  })

  it('keeps neither the text nor what it is bound to in the box', () => {
    const kept = JSON.stringify(sealText(KEY, 'super secret diff content', 'bound-to-this'))
    expect(kept).not.toContain('super secret')
    expect(kept).not.toContain(Buffer.from('super secret').toString('base64').slice(0, 12))
    expect(kept).not.toContain('bound-to-this')
  })

  it('does not seal under a key of the wrong length', () => {
    expect(() => sealText(randomBytes(16), 'text', BOUND)).toThrow()
    expect(() => sealText(randomBytes(33), 'text', BOUND)).toThrow()
  })
})

describe('what an entry is bound to', () => {
  it('binds a snippet to its id, its salt and when it was made', () => {
    expect(snippetBinding('s1', 'salt', 5)).toBe('s1|salt|5')
  })

  it('binds a saved diff to its id, when it was made, when it expires and who sent it', () => {
    expect(diffBinding('d1', 1000, 2000, 'ana')).toBe('d1|1000|2000|ana')
  })

  it('binds a saved diff nobody sent to an empty sender', () => {
    expect(diffBinding('d1', 1000, 2000)).toBe('d1|1000|2000|')
    expect(diffBinding('d1', 1000, 2000, null)).toBe('d1|1000|2000|')
  })

  it('binds a saved diff that never expires to an empty expiry', () => {
    expect(diffBinding('d1', 1000, null)).toBe('d1|1000||')
  })

  it('opens an entry only under the binding it was sealed with', () => {
    const sealed = sealText(KEY, 'body', diffBinding('d1', 1000, 2000, 'ana'))
    expect(openText(KEY, sealed, diffBinding('d1', 1000, 2000, 'ana'))).toBe('body')
    expect(openText(KEY, sealed, diffBinding('d1', 1000, 2000))).toBeNull()
    expect(openText(KEY, sealed, diffBinding('d1', 1000, 9000, 'ana'))).toBeNull()
    expect(openText(KEY, sealed, snippetBinding('d1', '1000', 2000))).toBeNull()
  })
})
