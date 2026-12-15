import { describe, expect, it } from 'vitest'
import { diffLifetime } from '../../../../src/App/RendererProcess/Vault/diffLifetime'

const NOW = 1_000_000_000
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

describe("a saved diff's lifetime", () => {
  it('is kept, with no text, when it never expires', () => {
    expect(diffLifetime(null, NOW)).toEqual({
      state: 'kept',
      textKey: '',
      remaining: { hours: 0, minutes: 0, seconds: 0 }
    })
  })

  it('is expired at the moment it ends and after', () => {
    expect([diffLifetime(NOW, NOW).state, diffLifetime(NOW - 1, NOW).textKey]).toEqual([
      'expired',
      'savedDiffRow.lifetime.expired'
    ])
  })

  it('counts hours and minutes while more than an hour is left', () => {
    expect(diffLifetime(NOW + 2 * HOUR + 5 * MINUTE + 9 * SECOND, NOW)).toEqual({
      state: 'left',
      textKey: 'savedDiffRow.lifetime.hours',
      remaining: { hours: 2, minutes: 5, seconds: 9 }
    })
  })

  it('counts minutes and seconds under an hour', () => {
    expect(diffLifetime(NOW + 20 * MINUTE + 3 * SECOND, NOW)).toMatchObject({
      state: 'left',
      textKey: 'savedDiffRow.lifetime.minutes',
      remaining: { minutes: 20, seconds: 3 }
    })
  })

  it('is soon from fifteen minutes out', () => {
    expect([
      diffLifetime(NOW + 15 * MINUTE, NOW).state,
      diffLifetime(NOW + 15 * MINUTE + 1, NOW).state
    ]).toEqual(['soon', 'left'])
  })

  it('counts seconds alone in the last minute', () => {
    expect(diffLifetime(NOW + 42 * SECOND, NOW)).toMatchObject({
      state: 'soon',
      textKey: 'savedDiffRow.lifetime.seconds',
      remaining: { seconds: 42 }
    })
  })
})
