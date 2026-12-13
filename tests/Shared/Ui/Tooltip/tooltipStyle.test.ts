import { describe, expect, it } from 'vitest'
import { tooltipStyle } from '../../../../src/Shared/Ui/Tooltip/tooltipStyle'

const STAGE = { width: 800, height: 600 }
const boxOf = (
  left: number,
  top: number,
  size: { width: number; height: number }
): DOMRectReadOnly => new DOMRect(left, top, size.width, size.height)

describe('a tooltip before it is measured', () => {
  it('sits under the middle of its anchor', () => {
    expect(tooltipStyle(boxOf(100, 50, { width: 40, height: 20 }), null, STAGE)).toEqual({
      left: '120px',
      top: '76px'
    })
  })
})

describe('a measured tooltip', () => {
  const anchor = boxOf(100, 50, { width: 40, height: 20 })

  it('stays where it is when it fits', () => {
    expect(tooltipStyle(anchor, boxOf(60, 76, { width: 120, height: 30 }), STAGE)).toEqual({
      left: '120px',
      top: '76px'
    })
  })

  it('is nudged in off the left edge and off the right one', () => {
    expect(tooltipStyle(anchor, boxOf(-20, 76, { width: 120, height: 30 }), STAGE).left).toBe(
      '148px'
    )
    expect(tooltipStyle(anchor, boxOf(750, 76, { width: 120, height: 30 }), STAGE).left).toBe(
      '42px'
    )
  })

  it('goes above its anchor where there is no room below', () => {
    expect(tooltipStyle(anchor, boxOf(60, 580, { width: 120, height: 30 }), STAGE).top).toBe('14px')
  })
})
