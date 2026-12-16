import { describe, expect, it } from 'vitest'
import { groupedFingerprint } from '../../../../../src/Modules/Sharing/Domain/PublicKey/groupedFingerprint'

describe('groupedFingerprint', () => {
  it('splits a fingerprint into groups of four', () => {
    expect(groupedFingerprint('5497c60ffb84443a98e29fb5dff7f312')).toBe(
      '5497 c60f fb84 443a 98e2 9fb5 dff7 f312'
    )
  })

  it('leaves a short last group as it is, and nothing as nothing', () => {
    expect(groupedFingerprint('abcdef')).toBe('abcd ef')
    expect(groupedFingerprint('')).toBe('')
  })
})
