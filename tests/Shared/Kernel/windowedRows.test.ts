import { describe, expect, it } from 'vitest'
import { windowedRows } from '../../../src/Shared/Kernel/windowedRows'

const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const shown = (start: number, end: number, kept: readonly number[] = []): unknown[] =>
  windowedRows({ items: ITEMS, start, end, rowHeight: 10, kept })

describe('the rows of a window', () => {
  it('are the entries inside it, between gaps as tall as what is left out', () => {
    expect(shown(2, 4)).toEqual([
      { gap: 20, from: 0 },
      { entry: 'c' },
      { entry: 'd' },
      { gap: 40, from: 4 }
    ])
  })

  it('have no gap at an edge the window reaches', () => {
    expect(shown(0, 8)).toEqual(ITEMS.map((entry) => ({ entry })))
  })

  it('are one gap when the window is empty', () => {
    expect(shown(0, 0)).toEqual([{ gap: 80, from: 0 }])
  })

  it('include a kept place before or after the window, each in its own place', () => {
    expect(shown(3, 5, [7, 0, 7])).toEqual([
      { entry: 'a' },
      { gap: 20, from: 1 },
      { entry: 'd' },
      { entry: 'e' },
      { gap: 20, from: 5 },
      { entry: 'h' }
    ])
  })

  it('ignore a kept place inside the window, or outside the list', () => {
    expect(shown(2, 4, [3, -1, 8])).toEqual(shown(2, 4))
  })

  it('are nothing for an empty list', () => {
    expect(windowedRows({ items: [], start: 0, end: 0, rowHeight: 10, kept: [] })).toEqual([])
  })
})
