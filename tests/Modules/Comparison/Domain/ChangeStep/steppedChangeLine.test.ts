import { describe, expect, it } from 'vitest'
import { steppedChangeLine } from '../../../../../src/Modules/Comparison/Domain/ChangeStep/steppedChangeLine'
import type { LineChange } from '../../../../../src/Modules/Comparison/Domain/Toolbar/diffLineStats'

const changeAt = (start: number, end: number = start): LineChange => ({
  originalStartLineNumber: start,
  originalEndLineNumber: end,
  modifiedStartLineNumber: start,
  modifiedEndLineNumber: end
})

const CHANGES = [changeAt(3), changeAt(8, 10), changeAt(20)]

describe('steppedChangeLine', () => {
  it('goes forward to the first change below the line', () => {
    expect(steppedChangeLine({ changes: CHANGES, line: 1, delta: 1 })).toBe(3)
    expect(steppedChangeLine({ changes: CHANGES, line: 3, delta: 1 })).toBe(8)
    expect(steppedChangeLine({ changes: CHANGES, line: 9, delta: 1 })).toBe(20)
  })

  it('wraps forward from the last change to the first', () => {
    expect(steppedChangeLine({ changes: CHANGES, line: 20, delta: 1 })).toBe(3)
    expect(steppedChangeLine({ changes: CHANGES, line: 99, delta: 1 })).toBe(3)
  })

  it('goes back to the last change above the line', () => {
    expect(steppedChangeLine({ changes: CHANGES, line: 20, delta: -1 })).toBe(8)
    expect(steppedChangeLine({ changes: CHANGES, line: 9, delta: -1 })).toBe(8)
    expect(steppedChangeLine({ changes: CHANGES, line: 8, delta: -1 })).toBe(3)
  })

  it('wraps back from the first change to the last', () => {
    expect(steppedChangeLine({ changes: CHANGES, line: 3, delta: -1 })).toBe(20)
    expect(steppedChangeLine({ changes: CHANGES, line: 1, delta: -1 })).toBe(20)
  })

  it('stays on a lone change, and has nowhere to go with none', () => {
    expect(steppedChangeLine({ changes: [changeAt(5)], line: 5, delta: 1 })).toBe(5)
    expect(steppedChangeLine({ changes: [changeAt(5)], line: 5, delta: -1 })).toBe(5)
    expect(steppedChangeLine({ changes: [], line: 5, delta: 1 })).toBeNull()
    expect(steppedChangeLine({ changes: [], line: 5, delta: -1 })).toBeNull()
  })

  it('lands on the first line for lines removed above it', () => {
    const removedAtTop = { ...changeAt(1, 2), modifiedStartLineNumber: 0, modifiedEndLineNumber: 0 }
    expect(steppedChangeLine({ changes: [removedAtTop, changeAt(9)], line: 9, delta: 1 })).toBe(1)
  })
})
