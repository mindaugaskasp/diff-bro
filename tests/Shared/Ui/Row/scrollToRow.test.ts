import { describe, expect, it } from 'vitest'
import { scrollToRow } from '../../../../src/Shared/Ui/Row/scrollToRow'

function boxOf(clientHeight: number): HTMLElement {
  const box = document.createElement('div')
  Object.defineProperty(box, 'clientHeight', { value: clientHeight })
  return box
}

describe('scrollToRow', () => {
  it('scrolls a box to a row by its place in the list, drawn or not', () => {
    const box = boxOf(200)
    scrollToRow(box, { index: 100, rowHeight: 20 })
    expect(box.scrollTop).toBe(1910)
  })

  it('tells whoever listens to the box at once, and not a frame later', () => {
    const box = boxOf(200)
    const heard: number[] = []
    box.addEventListener('scroll', () => heard.push(box.scrollTop))
    scrollToRow(box, { index: 100, rowHeight: 20 })
    expect(heard).toEqual([1910])
  })

  it('leaves a box showing the row where it is', () => {
    const box = boxOf(200)
    scrollToRow(box, { index: 3, rowHeight: 20, lead: 20 })
    expect(box.scrollTop).toBe(0)
  })

  it('does nothing with no box', () => {
    expect(() => {
      scrollToRow(null, { index: 3, rowHeight: 20 })
    }).not.toThrow()
  })
})
