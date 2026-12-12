import { randomBytes } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { KEY_BYTES, PINNED_COST, costFrom, derivedKey } from './cryptSubject'

const QUICK = { N: 2 ** 10, r: 8, p: 1 }
const hexOf = (bytes: Uint8Array): string => Buffer.from(bytes).toString('hex')

describe('a recorded cost that is refused', () => {
  it.each([
    ['none', undefined],
    ['null', null],
    ['text', 'nope'],
    ['a number', 131072],
    ['a list', []],
    ['an empty record', {}]
  ])('refuses %s', (_what, recorded) => {
    expect(costFrom(recorded)).toBeNull()
  })

  it.each([
    ['is not a power of two', 3],
    ['is one', 1],
    ['is zero', 0],
    ['is negative', -(2 ** 10)],
    ['is a fraction', 2.5],
    ['is text', '131072'],
    ['is over the cap', 2 ** 21],
    ['is far over the cap', 2 ** 30]
  ])('refuses an N that %s', (_what, costN) => {
    expect(costFrom({ N: costN, r: 8, p: 1 })).toBeNull()
  })

  it.each([0, 17, -1, 1.5, '8', undefined])('refuses an r of %s', (costR) => {
    expect(costFrom({ N: 2 ** 14, r: costR, p: 1 })).toBeNull()
  })

  it.each([0, 5, 99, -1, 1.5, '1', undefined])('refuses a p of %s', (costP) => {
    expect(costFrom({ N: 2 ** 14, r: 8, p: costP })).toBeNull()
  })

  it('refuses a cost whose working memory is over the cap, each part being in bounds', () => {
    expect(costFrom({ N: 2 ** 20, r: 2, p: 1 })).toEqual({ N: 2 ** 20, r: 2, p: 1 })
    expect(costFrom({ N: 2 ** 20, r: 3, p: 1 })).toBeNull()
    expect(costFrom({ N: 2 ** 17, r: 16, p: 1 })).toEqual({ N: 2 ** 17, r: 16, p: 1 })
    expect(costFrom({ N: 2 ** 18, r: 16, p: 1 })).toBeNull()
  })
})

describe('a recorded cost that is taken', () => {
  it('is pinned at N = 2^17, r = 8, p = 1 for everything written now', () => {
    expect(PINNED_COST).toEqual({ N: 131072, r: 8, p: 1 })
    expect(KEY_BYTES).toBe(32)
    expect(costFrom(PINNED_COST)).toEqual(PINNED_COST)
  })

  it('takes an older, cheaper cost, so a file written before the pin still opens', () => {
    expect(costFrom({ N: 2 ** 14, r: 8, p: 1 })).toEqual({ N: 2 ** 14, r: 8, p: 1 })
  })

  it('takes the least and the most each part may be', () => {
    expect(costFrom({ N: 2, r: 1, p: 1 })).toEqual({ N: 2, r: 1, p: 1 })
    expect(costFrom({ N: 2 ** 20, r: 1, p: 4 })).toEqual({ N: 2 ** 20, r: 1, p: 4 })
  })

  it('takes the three parts and nothing else that was recorded with them', () => {
    expect(costFrom({ N: 2 ** 14, r: 8, p: 1, maxmem: 2 ** 40, salt: 'x' })).toEqual({
      N: 2 ** 14,
      r: 8,
      p: 1
    })
  })
})

describe('deriving a key', () => {
  const salt = randomBytes(16)

  it('derives the same thirty-two bytes from the same passphrase, salt and cost', async () => {
    const first = await derivedKey('correct horse', salt, QUICK)
    const second = await derivedKey('correct horse', salt, QUICK)
    expect(first).toHaveLength(32)
    expect(hexOf(first)).toBe(hexOf(second))
  })

  it('derives another key from another passphrase, salt or cost', async () => {
    const key = hexOf(await derivedKey('correct horse', salt, QUICK))
    expect(hexOf(await derivedKey('correct horsf', salt, QUICK))).not.toBe(key)
    expect(hexOf(await derivedKey('correct horse', randomBytes(16), QUICK))).not.toBe(key)
    expect(hexOf(await derivedKey('correct horse', salt, { ...QUICK, N: 2 ** 11 }))).not.toBe(key)
    expect(hexOf(await derivedKey('correct horse', salt, { ...QUICK, r: 4 }))).not.toBe(key)
    expect(hexOf(await derivedKey('correct horse', salt, { ...QUICK, p: 2 }))).not.toBe(key)
  })

  it('derives at the pinned cost when none is given', async () => {
    const pinned = await derivedKey('correct horse', salt, PINNED_COST)
    expect(hexOf(await derivedKey('correct horse', salt))).toBe(hexOf(pinned))
  })

  it('derives the key scrypt is known to give', async () => {
    const key = await derivedKey('password', Buffer.from('NaCl'), { N: 1024, r: 8, p: 16 })
    expect(hexOf(key)).toBe('fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b373162')
  })

  it('does not derive at a cost whose working memory is over the cap', async () => {
    await expect(derivedKey('correct horse', salt, { N: 2 ** 20, r: 8, p: 1 })).rejects.toThrow()
  })
})
