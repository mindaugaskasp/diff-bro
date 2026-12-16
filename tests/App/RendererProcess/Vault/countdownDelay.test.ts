import { describe, expect, it } from 'vitest'
import { countdownDelay } from '../../../../src/App/RendererProcess/Vault/countdownDelay'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

describe('when the vault clock next wakes', () => {
  it('never, with only kept or expired diffs', () => {
    expect(countdownDelay([], 0)).toBeNull()
    expect(countdownDelay([null, 5], 10)).toBeNull()
  })

  it('just after the next minute turns over on a chip above an hour', () => {
    expect(countdownDelay([3 * HOUR + 25_000], 0)).toBe(25_001)
    expect(countdownDelay([2 * HOUR], 0)).toBe(1)
  })

  it('at the soonest of several chips', () => {
    expect(countdownDelay([2 * HOUR + 40_000, 5 * HOUR + 10_000, null], 0)).toBe(10_001)
  })

  it('each second while a chip shows seconds', () => {
    expect(countdownDelay([30 * MINUTE + 400, 5 * HOUR + 7000], 0)).toBe(401)
    expect(countdownDelay([HOUR], 0)).toBe(1)
  })

  it('just after a diff in its last moments expires', () => {
    expect(countdownDelay([1_000_250], 1_000_000)).toBe(251)
  })
})
