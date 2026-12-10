import { describe, expect, it } from 'vitest'
import { hashTextChannel } from '../../../../src/Modules/TextTools/Contract/HashTextChannel'

const MEBIBYTE = 1024 * 1024
const DIGESTS = { md5: 'a', sha1: 'b', sha256: 'c', sha512: 'd', crc32: 'e' }

describe('hashTextChannel', () => {
  it('keeps the wire name and method the renderer already calls', () => {
    expect(hashTextChannel.name).toBe('hash:text')
    expect(hashTextChannel.method).toBe('hashText')
  })

  it.each([
    ['a number', { text: 42 }],
    ['no text', {}],
    ['a bare string', 'abc'],
    ['text over 16 MiB', { text: 'x'.repeat(16 * MEBIBYTE + 1) }]
  ])('refuses %s', (_label, request) => {
    expect(hashTextChannel.request.safeParse(request).success).toBe(false)
  })

  it('accepts text up to the cap, and the empty string', () => {
    expect(hashTextChannel.request.safeParse({ text: '' }).success).toBe(true)
    expect(hashTextChannel.request.safeParse({ text: 'x'.repeat(16 * MEBIBYTE) }).success).toBe(
      true
    )
  })

  it('answers with every digest, and has no failure of its own', () => {
    expect(hashTextChannel.response.safeParse({ ok: true, value: DIGESTS }).success).toBe(true)
    expect(hashTextChannel.response.safeParse({ ok: true, value: { md5: 'a' } }).success).toBe(
      false
    )
    expect(hashTextChannel.response.safeParse({ ok: false, error: 'any' }).success).toBe(false)
  })
})
