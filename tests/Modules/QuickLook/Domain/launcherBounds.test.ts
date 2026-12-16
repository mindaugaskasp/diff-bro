import { describe, expect, it } from 'vitest'
import { launcherBounds } from '../../../../src/Modules/QuickLook/Domain/launcherBounds'

const WIDE = { x: 0, y: 0, width: 1440, height: 900 }

describe('where the launcher window goes on a summons', () => {
  it('is the full card and its gutter on the overlay route, whatever size it was', () => {
    for (const current of [
      { width: 400, height: 200 },
      { width: 3000, height: 2000 }
    ]) {
      expect(launcherBounds(WIDE, { route: 'overlay', current })).toEqual({
        x: 320,
        y: 98,
        width: 800,
        height: 520
      })
    }
  })

  it('keeps the size a resized window was last fitted to, its top on the full card’s line', () => {
    expect(launcherBounds(WIDE, { route: 'native', current: { width: 600, height: 300 } })).toEqual(
      { x: 420, y: 118, width: 600, height: 300 }
    )
  })

  it('is never larger than the full card on the native route', () => {
    expect(
      launcherBounds(WIDE, { route: 'native', current: { width: 3000, height: 2000 } })
    ).toEqual({ x: 340, y: 118, width: 760, height: 480 })
  })

  it('sits on the display it is given, a card sized to fit it', () => {
    const small = { x: 1440, y: 0, width: 600, height: 500 }
    expect(
      launcherBounds(small, { route: 'native', current: { width: 760, height: 480 } })
    ).toEqual({ x: 1480, y: 22, width: 520, height: 420 })
    expect(
      launcherBounds(small, { route: 'overlay', current: { width: 760, height: 480 } })
    ).toEqual({ x: 1460, y: 2, width: 560, height: 460 })
  })

  it('keeps the overlay window inside a display too short for the card and its gutter', () => {
    const tiny = { x: 0, y: 25, width: 500, height: 330 }
    const bounds = launcherBounds(tiny, { route: 'overlay', current: { width: 0, height: 0 } })
    expect(bounds.y).toBe(25)
  })
})
