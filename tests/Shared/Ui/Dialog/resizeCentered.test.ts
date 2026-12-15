import { describe, expect, it } from 'vitest'
import { type Drag, resizeCentered } from '../../../../src/Shared/Ui/Dialog/resizeCentered'
import { RESIZE_GRIPS } from '../../../../src/Shared/Ui/Dialog/resizeGrips'

const START = { width: 600, height: 400 }
const LIMITS = { min: { width: 320, height: 240 }, max: { width: 2000, height: 2000 } }

const sizeAfter = (grip: Drag['grip'], x: number, y: number): ReturnType<typeof resizeCentered> =>
  resizeCentered({ grip, start: START, moved: { x, y }, ...LIMITS })

describe('resizeCentered', () => {
  // The dialog is centred, so the cursor's movement counts double: the dragged
  // edge stays under the pointer while both sides move out.
  it('grows the width from the east edge, and from the west edge dragged left', () => {
    expect(sizeAfter('e', 50, 0)).toEqual({ width: 700, height: 400 })
    expect(sizeAfter('w', -50, 0)).toEqual({ width: 700, height: 400 })
    expect(sizeAfter('w', 50, 0)).toEqual({ width: 500, height: 400 })
  })

  it('grows the height from the south edge, and from the north edge dragged up', () => {
    expect(sizeAfter('s', 0, 30)).toEqual({ width: 600, height: 460 })
    expect(sizeAfter('n', 0, -30)).toEqual({ width: 600, height: 460 })
  })

  it('ignores movement across an edge grip', () => {
    expect(sizeAfter('e', 0, 80)).toEqual(START)
    expect(sizeAfter('s', 80, 0)).toEqual(START)
  })

  it('changes both dimensions from a corner, each by its own edge', () => {
    expect(sizeAfter('se', 25, 25)).toEqual({ width: 650, height: 450 })
    expect(sizeAfter('nw', 25, 25)).toEqual({ width: 550, height: 350 })
    expect(sizeAfter('ne', 25, 25)).toEqual({ width: 650, height: 350 })
    expect(sizeAfter('sw', 25, 25)).toEqual({ width: 550, height: 450 })
  })

  it('clamps to the minimum and to the maximum, in whole pixels', () => {
    expect(sizeAfter('se', -1000, -1000)).toEqual(LIMITS.min)
    expect(sizeAfter('se', 5000, 5000)).toEqual(LIMITS.max)
    expect(sizeAfter('e', 0.3, 0)).toEqual({ width: 601, height: 400 })
  })

  it('has eight grips: four edges, then four corners', () => {
    expect(RESIZE_GRIPS).toEqual(['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'])
  })
})
