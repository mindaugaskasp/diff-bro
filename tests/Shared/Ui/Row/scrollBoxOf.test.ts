import { afterEach, describe, expect, it } from 'vitest'
import { scrollBoxOf } from '../../../../src/Shared/Ui/Row/scrollBoxOf'

function nestedBoxes(...overflows: string[]): HTMLElement[] {
  const boxes = overflows.map((overflowY) => {
    const box = document.createElement('div')
    Object.assign(box.style, { overflowY })
    return box
  })
  for (const [depth, box] of boxes.entries()) (boxes[depth - 1] ?? document.body).append(box)
  return boxes
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('the box an element scrolls in', () => {
  it('is the nearest one around it that scrolls up and down', () => {
    const [outer, inner, plain, leaf] = nestedBoxes('scroll', 'auto', 'visible', '')
    expect(leaf && scrollBoxOf(leaf)).toBe(inner)
    expect(plain && scrollBoxOf(plain)).toBe(inner)
    expect(inner && scrollBoxOf(inner)).toBe(outer)
  })

  it('is never the element itself, and none when nothing around it scrolls', () => {
    const [alone] = nestedBoxes('auto')
    expect(alone && scrollBoxOf(alone)).toBeNull()
  })
})
