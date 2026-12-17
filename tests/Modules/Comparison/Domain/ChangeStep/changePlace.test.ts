import { describe, expect, it } from 'vitest'
import { changePlace } from '../../../../../src/Modules/Comparison/Domain/ChangeStep/changePlace'
import type { LineChange } from '../../../../../src/Modules/Comparison/Domain/Toolbar/diffLineStats'

const changeAt = (start: number, end: number = start): LineChange => ({
  originalStartLineNumber: start,
  originalEndLineNumber: end,
  modifiedStartLineNumber: start,
  modifiedEndLineNumber: end
})

const CHANGES = [changeAt(3), changeAt(8, 10), changeAt(20)]

describe('changePlace', () => {
  it('is the change the line is on, counted from one', () => {
    expect(changePlace(CHANGES, 3)).toBe(1)
    expect(changePlace(CHANGES, 8)).toBe(2)
    expect(changePlace(CHANGES, 20)).toBe(3)
  })

  it('is the last change above a line that is on none', () => {
    expect(changePlace(CHANGES, 5)).toBe(1)
    expect(changePlace(CHANGES, 9)).toBe(2)
    expect(changePlace(CHANGES, 400)).toBe(3)
  })

  it('is the first change above them all', () => {
    expect(changePlace(CHANGES, 1)).toBe(1)
    expect(changePlace([], 1)).toBe(1)
  })
})
