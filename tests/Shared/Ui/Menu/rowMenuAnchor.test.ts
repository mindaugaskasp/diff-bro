import { describe, expect, it } from 'vitest'
import { rowMenuAnchor } from '../../../../src/Shared/Ui/Menu/rowMenuAnchor'

const row = (): Element => {
  const element = document.createElement('li')
  element.getBoundingClientRect = (): DOMRect =>
    DOMRect.fromRect({ x: 40, y: 100, width: 200, height: 20 })
  return element
}

describe('where a row menu opens', () => {
  it('is at the pointer', () => {
    const pressed = new MouseEvent('contextmenu', { clientX: 12, clientY: 34 })
    expect(rowMenuAnchor(pressed, row())).toEqual({ x: 12, y: 34 })
  })

  it('is under the row’s leading edge from the keyboard, which gives no pointer', () => {
    expect(rowMenuAnchor(new MouseEvent('contextmenu'), row())).toEqual({ x: 40, y: 120 })
  })
})
