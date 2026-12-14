import { describe, expect, it } from 'vitest'
import { gutterSpot } from '../../../../src/Modules/Runner/Renderer/gutterSpot'
import { gutterEditor } from './gutterEditor'

const HOVERED = { line: 3, range: { firstLine: 1, lastLine: 3 }, height: 20 }

describe('gutterSpot', () => {
  it('sits on the hovered line number, in viewport pixels', () => {
    expect(gutterSpot(gutterEditor(), HOVERED)).toEqual({
      line: 3,
      firstLine: 1,
      lastLine: 3,
      top: 130,
      left: 13,
      width: 30,
      height: 20
    })
  })

  it('measures from the window corner once the editor has no element', () => {
    expect(gutterSpot(gutterEditor(null), HOVERED)).toMatchObject({ top: 30, left: 8 })
  })
})
