import { describe, expect, it } from 'vitest'
import { SIDEBAR_MAX, SIDEBAR_MIN, SIDEBAR_W, clampSidebarWidth, sidebarWidthOf } from './subject'

describe('clampSidebarWidth', () => {
  it('widens up to the cap and no further', () => {
    expect(clampSidebarWidth(SIDEBAR_W + 20)).toBe(SIDEBAR_W + 20)
    expect(clampSidebarWidth(SIDEBAR_MAX)).toBe(SIDEBAR_MAX)
    expect(clampSidebarWidth(4000)).toBe(SIDEBAR_MAX)
  })

  it('narrows by 100px under the designed width and no further', () => {
    expect(SIDEBAR_MIN).toBe(SIDEBAR_W - 100)
    expect(clampSidebarWidth(SIDEBAR_W - 1)).toBe(SIDEBAR_W - 1)
    expect(clampSidebarWidth(0)).toBe(SIDEBAR_MIN)
    expect(clampSidebarWidth(-500)).toBe(SIDEBAR_MIN)
  })

  // The width is the whole sidebar since the rail went (#144): 312, what the
  // 56px rail and the 256px panel made together.
  it('opens at the old rail and panel together', () => {
    expect(SIDEBAR_W).toBe(312)
    expect(sidebarWidthOf(null)).toBe(312)
  })

  it('is half again the default at most', () => {
    expect(SIDEBAR_MAX).toBe(Math.round(SIDEBAR_W * 1.5))
  })

  it('falls back to the default on anything that is not a number', () => {
    for (const [index, junk] of [undefined, null, Number.NaN, 'wide', {}].entries()) {
      expect(clampSidebarWidth(junk), `junk ${String(index)}`).toBe(SIDEBAR_W)
    }
  })

  it('rounds a fractional width, and reads a numeric string', () => {
    expect(clampSidebarWidth(SIDEBAR_W + 10.6)).toBe(SIDEBAR_W + 11)
    expect(clampSidebarWidth(String(SIDEBAR_W + 5))).toBe(SIDEBAR_W + 5)
  })
})

describe('sidebarWidthOf', () => {
  it('round-trips a stored width', () => {
    expect(sidebarWidthOf(JSON.stringify({ width: SIDEBAR_W + 12 }))).toBe(SIDEBAR_W + 12)
  })

  // A hand-edited file must not be able to widen it past the cap, or leave the
  // sidebar a sliver nothing can be read in.
  it('clamps and defaults rather than trusting the file', () => {
    expect(sidebarWidthOf(JSON.stringify({ width: 9000 }))).toBe(SIDEBAR_MAX)
    expect(sidebarWidthOf(JSON.stringify({ width: 10 }))).toBe(SIDEBAR_MIN)
    expect(sidebarWidthOf('{ not json')).toBe(SIDEBAR_W)
    expect(sidebarWidthOf(null)).toBe(SIDEBAR_W)
  })

  it('defaults over a file that holds null', () => {
    expect(sidebarWidthOf('null')).toBe(SIDEBAR_W)
  })
})
