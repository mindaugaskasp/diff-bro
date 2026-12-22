import { describe, expect, it } from 'vitest'
import { placeByAnchor } from '../../../../src/Shared/Ui/Menu/placeByAnchor'

const panel = { w: 270, h: 160 }
const view = { w: 1000, h: 700 }

describe('placeByAnchor', () => {
  it('opens just under its anchor, from the anchor’s left edge', () => {
    const anchor = { left: 14, top: 220, bottom: 246 }
    expect(placeByAnchor({ anchor, panel, view })).toEqual({ x: 14, y: 250 })
  })

  it('opens above an anchor with no room under it', () => {
    const anchor = { left: 14, top: 600, bottom: 626 }
    expect(placeByAnchor({ anchor, panel, view })).toEqual({ x: 14, y: 436 })
  })

  it('takes the last pixel under the anchor before it flips', () => {
    const fits = { left: 14, top: 506, bottom: 532 }
    const flips = { left: 14, top: 507, bottom: 533 }
    expect(placeByAnchor({ anchor: fits, panel, view }).y).toBe(536)
    expect(placeByAnchor({ anchor: flips, panel, view }).y).toBe(343)
  })

  it('stays inside the window whatever the anchor', () => {
    const offRight = { left: 900, top: 20, bottom: 46 }
    const noRoomEitherWay = { left: -30, top: 60, bottom: 650 }
    expect(placeByAnchor({ anchor: offRight, panel, view })).toEqual({ x: 726, y: 50 })
    expect(placeByAnchor({ anchor: noRoomEitherWay, panel, view })).toEqual({ x: 4, y: 4 })
  })
})
