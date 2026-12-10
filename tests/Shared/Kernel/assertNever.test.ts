import { describe, expect, it } from 'vitest'
import { assertNever } from '../../../src/Shared/Kernel/assertNever'

type Side = 'left' | 'right'

function mirror(side: Side): Side {
  switch (side) {
    case 'left':
      return 'right'
    case 'right':
      return 'left'
    default:
      return assertNever(side)
  }
}

// Stands in for data that arrived from outside the type system.
function isSide(_candidate: string): _candidate is Side {
  return true
}

describe('assertNever', () => {
  it('is never reached when every case is handled', () => {
    expect(mirror('left')).toBe('right')
  })

  it('throws, naming the case, when a value escapes the type', () => {
    const escaped = 'centre'
    expect(() => (isSide(escaped) ? mirror(escaped) : escaped)).toThrow(
      new TypeError('Unhandled case: "centre"')
    )
  })
})
