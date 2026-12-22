import { describe, expect, it } from 'vitest'
import { revealingPan } from '../../../../../src/Modules/Comparison/Domain/Diagram/revealingPan'

const STAGE = { left: 100, top: 50, right: 500, bottom: 350 }

describe('revealingPan', () => {
  it('moves nothing for a part in sight', () => {
    expect(revealingPan({ left: 120, top: 60, right: 200, bottom: 100 }, STAGE)).toEqual({
      x: 0,
      y: 0
    })
  })

  it('centres a part that lies off to one side', () => {
    expect(revealingPan({ left: 560, top: 180, right: 640, bottom: 220 }, STAGE)).toEqual({
      x: -300,
      y: 0
    })
    expect(revealingPan({ left: 60, top: 180, right: 140, bottom: 220 }, STAGE)).toEqual({
      x: 200,
      y: 0
    })
  })

  it('centres a part that lies above or below', () => {
    expect(revealingPan({ left: 260, top: 400, right: 340, bottom: 440 }, STAGE)).toEqual({
      x: 0,
      y: -220
    })
    expect(revealingPan({ left: 260, top: 0, right: 340, bottom: 60 }, STAGE)).toEqual({
      x: 0,
      y: 170
    })
  })
})
