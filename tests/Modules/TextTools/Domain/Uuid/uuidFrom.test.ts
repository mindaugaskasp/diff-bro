import { describe, expect, it } from 'vitest'
import { clockAndNode } from '../../../../../src/Modules/TextTools/Domain/Uuid/clockAndNode'
import { gregorianTicks } from '../../../../../src/Modules/TextTools/Domain/Uuid/gregorianTicks'
import { stampUuid } from '../../../../../src/Modules/TextTools/Domain/Uuid/stampUuid'
import { uuidBytes } from '../../../../../src/Modules/TextTools/Domain/Uuid/uuidBytes'
import { uuidText } from '../../../../../src/Modules/TextTools/Domain/Uuid/uuidText'
import { uuidV1From } from '../../../../../src/Modules/TextTools/Domain/Uuid/uuidV1From'
import { uuidV6From } from '../../../../../src/Modules/TextTools/Domain/Uuid/uuidV6From'
import { uuidV7From } from '../../../../../src/Modules/TextTools/Domain/Uuid/uuidV7From'

const ALL_ONES = new Uint8Array(16).fill(0xff)
const ALL_ZEROS = new Uint8Array(16)
const zeros = (count: number): number[] => Array.from({ length: count }, () => 0)
const COUNTING = Uint8Array.from({ length: 16 }, (_unused, index) => index)

describe('laying out a UUID', () => {
  it('writes sixteen bytes as 8-4-4-4-12', () => {
    expect(uuidText(COUNTING)).toBe('00010203-0405-0607-0809-0a0b0c0d0e0f')
    expect(uuidText(Uint8Array.from([...COUNTING, 0xff]))).toBe(
      '00010203-0405-0607-0809-0a0b0c0d0e0f'
    )
  })

  it('reads the hex digits back, whatever sits between them', () => {
    expect([...uuidBytes('{00010203-0405-0607-0809-0A0B0C0D0E0F}')]).toEqual([...COUNTING])
    expect([...uuidBytes('ff')]).toEqual([0xff, ...zeros(15)])
    expect([...uuidBytes('f')]).toEqual([0x0f, ...zeros(15)])
  })

  it('stamps a version and the RFC variant over what was there', () => {
    expect(stampUuid(ALL_ONES, 4)).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff')
    expect(stampUuid(ALL_ZEROS, 5)).toBe('00000000-0000-5000-8000-000000000000')
    expect([...ALL_ZEROS]).toEqual(zeros(16))
  })

  it('counts time from the Gregorian reform in 100-nanosecond ticks', () => {
    expect(gregorianTicks(0)).toBe(122_192_928_000_000_000n)
    expect(gregorianTicks(1)).toBe(122_192_928_000_010_000n)
  })

  it('sets the variant on the clock and the multicast bit on the node', () => {
    expect(clockAndNode(ALL_ZEROS)).toEqual([0x80, 0, 0x01, 0, 0, 0, 0, 0])
    expect(clockAndNode(ALL_ONES)).toEqual([0xbf, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])
    expect(clockAndNode(COUNTING)).toEqual([0x88, 9, 11, 11, 12, 13, 14, 15])
  })
})

describe('generating a UUID from given bytes', () => {
  it('lays version 1 out low field first', () => {
    expect(uuidV1From(ALL_ZEROS, 0)).toBe('13814000-1dd2-11b2-8000-010000000000')
    expect(uuidV1From(COUNTING, 1_700_000_000_000)).toBe('04afc000-833b-11ee-8809-0b0b0c0d0e0f')
  })

  it('lays version 6 out high field first', () => {
    expect(uuidV6From(ALL_ZEROS, 0)).toBe('1b21dd21-3814-6000-8000-010000000000')
    expect(uuidV6From(COUNTING, 1_700_000_000_000)).toBe('1ee833b0-4afc-6000-8809-0b0b0c0d0e0f')
  })

  it('leads version 7 with the milliseconds and keeps the random tail', () => {
    expect(uuidV7From(ALL_ONES, 1_700_000_000_000)).toBe('018bcfe5-6800-7fff-bfff-ffffffffffff')
    expect(uuidV7From(COUNTING, 0)).toBe('00000000-0000-7607-8809-0a0b0c0d0e0f')
  })
})
