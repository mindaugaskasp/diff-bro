import { describe, expect, it } from 'vitest'
import { fittedBounds } from '../../../../src/Modules/QuickLook/Domain/fittedBounds'

const CURRENT = { x: 100, y: 50, width: 760, height: 480 }

describe('a window resized to its card', () => {
  it('keeps its top and its middle as it shrinks', () => {
    expect(fittedBounds(CURRENT, { width: 600, height: 300 })).toEqual({
      x: 180,
      y: 50,
      width: 600,
      height: 300
    })
  })

  it('keeps its top and its middle as it grows', () => {
    expect(fittedBounds(CURRENT, { width: 800, height: 520 })).toEqual({
      x: 80,
      y: 50,
      width: 800,
      height: 520
    })
  })

  it('lands on a whole pixel when the change is odd', () => {
    expect(fittedBounds(CURRENT, { width: 757, height: 480 }).x).toBe(102)
  })
})
