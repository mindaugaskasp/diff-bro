import { describe, expect, it } from 'vitest'
import { keptZoom } from '../../../../../src/Modules/Comparison/Domain/Zoom/keptZoom'
import { ZOOM_DEFAULT } from '../../../../../src/Modules/Comparison/Domain/Zoom/zoomDefault'
import { ZOOM_STEPS } from '../../../../../src/Modules/Comparison/Domain/Zoom/zoomSteps'

describe('the zoom a relaunch comes back to', () => {
  it('is the kept level', () => {
    expect(keptZoom({ level: 1.5 })).toBe(1.5)
  })

  it('is held to the ends of the ladder', () => {
    expect(keptZoom({ level: 40 })).toBe(Math.max(...ZOOM_STEPS))
    expect(keptZoom({ level: 0.01 })).toBe(Math.min(...ZOOM_STEPS))
    expect(keptZoom({ level: -3 })).toBe(Math.min(...ZOOM_STEPS))
  })

  it('is unzoomed when nothing usable was kept', () => {
    for (const kept of [null, undefined, 'x', 2, {}, { level: '2' }, { level: Number.NaN }]) {
      expect(keptZoom(kept)).toBe(ZOOM_DEFAULT)
    }
    expect(keptZoom({ level: Number.POSITIVE_INFINITY })).toBe(ZOOM_DEFAULT)
  })
})
