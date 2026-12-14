import { describe, expect, it } from 'vitest'
import { describeUuid } from '../../../../../src/Modules/TextTools/Domain/Uuid/describeUuid'

const withVariantByte = (byte: string): string => `00000000-0000-4000-${byte}00-000000000000`

describe('describeUuid', () => {
  it.each([
    ['00', 'NCS'],
    ['7f', 'NCS'],
    ['80', 'RFC 4122'],
    ['bf', 'RFC 4122'],
    ['c0', 'Microsoft'],
    ['e0', 'reserved']
  ])('reads variant byte %s as %s', (byte, variant) => {
    expect(describeUuid(withVariantByte(byte))).toEqual({ version: 4, variant })
  })
})
