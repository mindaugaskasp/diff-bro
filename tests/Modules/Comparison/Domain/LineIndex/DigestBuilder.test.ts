import { describe, expect, it } from 'vitest'
import { DigestBuilder } from '../../../../../src/Modules/Comparison/Domain/LineIndex/DigestBuilder'

const digestOf = (text: string): { high: number; low: number } => {
  const builder = new DigestBuilder()
  for (const byte of Buffer.from(text)) builder.absorb(byte)
  return builder.digest()
}

describe('DigestBuilder', () => {
  it('starts at the FNV-1a offset basis', () => {
    expect(new DigestBuilder().digest()).toEqual({ high: 0xcbf29ce4, low: 0x84222325 })
  })

  it('matches the published 64-bit FNV-1a vectors', () => {
    expect(digestOf('a')).toEqual({ high: 0xaf63dc4c, low: 0x8601ec8c })
    expect(digestOf('foobar')).toEqual({ high: 0x85944171, low: 0xf73967e8 })
  })

  it('is back at the start once reset', () => {
    const builder = new DigestBuilder()
    builder.absorb(0x61)
    builder.reset()
    expect(builder.digest()).toEqual(new DigestBuilder().digest())
    builder.absorb(0x61)
    expect(builder.digest()).toEqual(digestOf('a'))
  })
})
