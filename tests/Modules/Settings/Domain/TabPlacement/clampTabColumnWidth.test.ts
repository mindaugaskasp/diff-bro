import { describe, expect, it } from 'vitest'
import { clampTabColumnWidth } from '../../../../../src/Modules/Settings/Domain/TabPlacement/clampTabColumnWidth'

describe('clampTabColumnWidth', () => {
  it('keeps a width in range, whole', () => {
    expect(clampTabColumnWidth(240.6)).toBe(241)
  })

  it('stops at the narrowest and the widest column', () => {
    expect([clampTabColumnWidth(20), clampTabColumnWidth(2000)]).toEqual([160, 360])
  })

  it('is the default for no width at all', () => {
    expect([null, undefined, 'wide'].map(clampTabColumnWidth)).toEqual([200, 200, 200])
  })
})
