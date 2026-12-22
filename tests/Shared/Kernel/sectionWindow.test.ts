import { describe, expect, it } from 'vitest'
import { sectionWindow } from '../../../src/Shared/Kernel/sectionWindow'

const ROWS = { total: 1000, rowHeight: 40, viewportHeight: 400 }

describe('the window of one list among several in a box', () => {
  it('is the rows in view and a margin, with padding for the rest', () => {
    expect(sectionWindow({ ...ROWS, top: -4000, overscan: 2 })).toEqual({
      start: 98,
      end: 112,
      padTop: 3920,
      padBottom: 35_520
    })
  })

  it('starts at the first row while the list begins inside the box', () => {
    expect(sectionWindow({ ...ROWS, top: 120, overscan: 2 })).toEqual({
      start: 0,
      end: 9,
      padTop: 0,
      padBottom: 39_640
    })
  })

  it('keeps eight rows of margin unless told otherwise', () => {
    const { start, end } = sectionWindow({ ...ROWS, top: -4000 })
    expect([start, end]).toEqual([92, 118])
  })

  it('draws no row of a list far below the box, or far above it', () => {
    const below = sectionWindow({ ...ROWS, top: 5000 })
    const above = sectionWindow({ ...ROWS, top: -90_000 })
    expect([below.start, below.end, below.padTop, below.padBottom]).toEqual([0, 0, 0, 40_000])
    expect([above.start, above.end, above.padTop, above.padBottom]).toEqual([1000, 1000, 40_000, 0])
  })

  it('draws no row, at full height, until the list and the box are measured', () => {
    const unplaced = { start: 0, end: 0, padTop: 0, padBottom: 40_000 }
    expect(sectionWindow({ ...ROWS, top: null })).toEqual(unplaced)
    expect(sectionWindow({ ...ROWS, top: 0, viewportHeight: 0 })).toEqual(unplaced)
  })

  it('draws every row when a row has no height to stand in for', () => {
    expect(sectionWindow({ ...ROWS, top: null, rowHeight: 0 })).toEqual({
      start: 0,
      end: 1000,
      padTop: 0,
      padBottom: 0
    })
  })
})
