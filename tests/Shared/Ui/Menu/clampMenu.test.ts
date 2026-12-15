import { describe, expect, it } from 'vitest'
import { clampMenu } from '../../../../src/Shared/Ui/Menu/clampMenu'

const menu = { w: 240, h: 180 }
const view = { w: 1000, h: 700 }

describe('clampMenu', () => {
  it('opens at the pointer when the menu fits there', () => {
    expect(clampMenu({ x: 100, y: 120, menu, view })).toEqual({ x: 100, y: 120 })
  })

  it('pulls a menu that would hang off the right or the bottom back inside, by a margin', () => {
    expect(clampMenu({ x: 900, y: 690, menu, view })).toEqual({ x: 756, y: 516 })
  })

  it('never opens tighter to the top left than the margin', () => {
    expect(clampMenu({ x: 0, y: -20, menu, view })).toEqual({ x: 4, y: 4 })
  })
})
