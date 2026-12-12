import { describe, expect, it } from 'vitest'
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  commitmentOf,
  confirmCode,
  formatCode,
  isCodeMatch,
  isRevealValid,
  newNonce,
  normalizeCode,
  pairingCode
} from './rulesSubject'

const ANA = 'aa'.repeat(16)
const BEN = 'bb'.repeat(16)
const exchange = {
  holderFp: ANA,
  adderFp: BEN,
  holderNonce: 'h'.repeat(44),
  adderNonce: 'a'.repeat(44)
}

describe('a pairing code, as text', () => {
  it.each([
    [null],
    [undefined],
    [7],
    [['ABC234']],
    [''],
    ['ABC23'],
    ['ABC2345'],
    ['ABC10O'],
    ['ABC23!'],
    ['ABCILU']
  ])('is not %j', (text) => {
    expect(normalizeCode(text)).toBeNull()
  })

  it('is six characters from an alphabet with no look-alikes, in any case and spacing', () => {
    expect(CODE_ALPHABET).toBe('23456789ABCDEFGHJKMNPQRSTVWXYZ')
    expect(CODE_LENGTH).toBe(6)
    expect(normalizeCode('abc 234')).toBe('ABC234')
    expect(normalizeCode(' AbC-2\t34\n')).toBe('ABC234')
    expect(formatCode('ABC234')).toBe('ABC 234')
  })

  it('matches what was typed whatever its case and spacing, and nothing else', () => {
    expect(isCodeMatch('ABC234', 'abc 234')).toBe(true)
    expect(isCodeMatch('ABC234', 'ABC235')).toBe(false)
    expect(isCodeMatch('ABC234', 'ABC23')).toBe(false)
    expect(isCodeMatch('ABC234', '')).toBe(false)
    expect(isCodeMatch(null, null)).toBe(false)
    expect(isCodeMatch('nope', 'nope')).toBe(false)
  })
})

// The adder commits before seeing the holder's nonce, so a man in the middle gets one guess.
describe('the commitment', () => {
  it('is kept by the nonce it was made from, and no other', () => {
    const nonce = newNonce()
    expect(isRevealValid(commitmentOf(nonce), nonce)).toBe(true)
    expect(isRevealValid(commitmentOf(nonce), newNonce())).toBe(false)
    expect(isRevealValid(commitmentOf(nonce).slice(1), nonce)).toBe(false)
  })

  it.each([
    [null, 'n'],
    ['c', null],
    [undefined, undefined],
    [7, 7],
    [{}, 'n']
  ])('is not kept by %j and %j', (commit, nonce) => {
    expect(isRevealValid(commit, nonce)).toBe(false)
  })

  it('is made from 32 random bytes, never the same twice', () => {
    const nonces = new Set(Array.from({ length: 50 }, () => newNonce()))
    expect(nonces.size).toBe(50)
    for (const nonce of nonces) expect(Buffer.from(nonce, 'base64')).toHaveLength(32)
    expect(commitmentOf('AAAA')).toBe('cJ6AyISHokEeHuTfufIqhhSS0gxHZRUMDHlKvXD4FHw=')
  })
})

describe('the code both screens derive', () => {
  it('is the same on both, and fixed by the two keys and the two nonces', () => {
    expect(pairingCode(exchange)).toBe(pairingCode({ ...exchange }))
    expect(pairingCode(exchange)).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{6}$/)
    expect(pairingCode(exchange)).toBe('3RZ2YP')
  })

  it.each([
    [{ holderFp: BEN }],
    [{ adderFp: ANA }],
    [{ holderNonce: 'x'.repeat(44) }],
    [{ adderNonce: 'x'.repeat(44) }],
    [{ holderFp: BEN, adderFp: ANA }],
    [{ holderNonce: exchange.adderNonce, adderNonce: exchange.holderNonce }]
  ])('changes with %j', (change) => {
    expect(pairingCode({ ...exchange, ...change })).not.toBe(pairingCode(exchange))
  })

  // Parts are length-prefixed, so moving a character between two of them is a change.
  it('changes when a character moves from one part to the next', () => {
    const moved = {
      ...exchange,
      holderNonce: `${exchange.holderNonce}a`,
      adderNonce: 'a'.repeat(43)
    }
    expect(pairingCode(moved)).not.toBe(pairingCode(exchange))
  })
})

describe('the confirm code', () => {
  it('is four characters, fixed by the pairing code however it was typed', () => {
    expect(confirmCode('ABC234')).toMatch(/^[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}$/)
    expect(confirmCode('abc 234')).toBe(confirmCode('ABC234'))
    expect(confirmCode('ABC235')).not.toBe(confirmCode('ABC234'))
    expect(confirmCode('ABC234')).toBe('FHMA')
  })

  it('is not the start of the pairing code', () => {
    expect('ABC234'.startsWith(confirmCode('ABC234'))).toBe(false)
  })
})
